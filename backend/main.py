import itertools
import json
import os
import time
from pathlib import Path
from typing import List, Literal, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=BASE_DIR / ".env")

MODEL_NAME = "gemini-3.5-flash-lite"
PLACEHOLDER_KEYS = {"", "your_api_key_here", "YOUR_API_KEY_HERE", "replace_me"}
MAX_RETRIES = 3
RETRY_DELAY_SECONDS = 2

app = FastAPI(
    title="RedThread API",
    description="AI-Powered Investigation & Timeline Reconstructor Backend",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SourceItem(BaseModel):
    id: str = Field(..., min_length=1)
    label: str = Field(..., min_length=1)
    title: str = Field(..., min_length=1)
    snippet: str = Field(..., min_length=1)
    url: str = Field(default="")


class AnalyzeRequest(BaseModel):
    sources: List[SourceItem] = Field(..., min_length=2)


class ConflictDetail(BaseModel):
    topic: str
    quote_a: str
    quote_b: str
    reason: str


class AgreementDetail(BaseModel):
    topic: str
    summary: str


class PairAnalysisResult(BaseModel):
    pair_id: str
    source_a: SourceItem
    source_b: SourceItem
    total_shared_claims: int
    conflicting_claims: int
    contradiction_pct: int
    severity: Literal["HIGH", "MEDIUM", "LOW"]
    summary: str
    conflicts: List[ConflictDetail]
    agreements: List[AgreementDetail]


class AnalyzeResponse(BaseModel):
    model: str
    pairs_analyzed: int
    results: List[PairAnalysisResult]


DossierStatus = Literal[
    "OPEN INVESTIGATION",
    "SOLVED",
    "UNSOLVED",
    "CONVICTED",
    "ACQUITTED",
    "UNDER TRIAL",
]

ALLOWED_DOSSIER_STATUSES = {
    "OPEN INVESTIGATION",
    "SOLVED",
    "UNSOLVED",
    "CONVICTED",
    "ACQUITTED",
    "UNDER TRIAL",
}

ALLOWED_NODE_TYPES = {"person", "location", "event", "evidence"}


class DossierRequest(BaseModel):
    case_name: str = Field(..., min_length=2)


class DossierTimelineItem(BaseModel):
    date: str
    time: Optional[str] = None
    area: str
    event: str
    source: str
    conflict: bool = False


class DossierNode(BaseModel):
    id: str
    type: Literal["person", "location", "event", "evidence"]
    label: str
    note: str


class DossierEdge(BaseModel):
    id: str
    source: str
    target: str
    label: str
    isConflict: bool = False
    sourceA: Optional[str] = None
    quoteA: Optional[str] = None
    sourceB: Optional[str] = None
    quoteB: Optional[str] = None
    reason: Optional[str] = None
    severity: Optional[Literal["HIGH", "MEDIUM", "LOW"]] = None
    contradictionPct: Optional[int] = None


class DossierResponse(BaseModel):
    title: str
    victims: List[str]
    accused: List[str]
    location: str
    status: DossierStatus
    summary: str
    timeline: List[DossierTimelineItem]
    corkboardNodes: List[DossierNode]
    corkboardEdges: List[DossierEdge]


def get_api_key() -> str:
    load_dotenv(dotenv_path=BASE_DIR / ".env", override=True)
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not api_key or api_key in PLACEHOLDER_KEYS:
        raise HTTPException(
            status_code=500,
            detail=(
                "GEMINI_API_KEY is missing or still set to the placeholder value in "
                "backend/.env. Please set a valid Gemini API key and retry."
            ),
        )
    return api_key


def compute_severity(contradiction_pct: int) -> Literal["HIGH", "MEDIUM", "LOW"]:
    if contradiction_pct >= 60:
        return "HIGH"
    if contradiction_pct >= 30:
        return "MEDIUM"
    return "LOW"


def is_503_error(exc: Exception) -> bool:
    code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
    if code == 503:
        return True
    message = str(exc).upper()
    return "503" in message or "UNAVAILABLE" in message


def extract_json_object(raw_text: str) -> dict:
    text = (raw_text or "").strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return json.loads(text)


def build_prompt(pairs: List[tuple[SourceItem, SourceItem]]) -> str:
    pair_blocks = []
    for src_a, src_b in pairs:
        pair_blocks.append(
            f"""PAIR_ID: "{src_a.id}__{src_b.id}"
- {src_a.label} (id="{src_a.id}"):
  Title: {src_a.title}
  URL: {src_a.url}
  Snippet: \"\"\"{src_a.snippet}\"\"\"
- {src_b.label} (id="{src_b.id}"):
  Title: {src_b.title}
  URL: {src_b.url}
  Snippet: \"\"\"{src_b.snippet}\"\"\""""
        )

    joined_pairs = "\n\n".join(pair_blocks)

    return f"""You are a strict forensic fact-checking analyst for RedThread.
Perform pairwise cross-examination on EVERY pair listed below.

CRITICAL GROUNDING RULES:
1. Rely EXCLUSIVELY on the exact text inside each source's Title and Snippet. Do NOT bring in outside facts, prior knowledge, or speculation.
2. Identify every factual claim that BOTH sources in a pair address (dates, times, counts, locations, actions, identities, causes, legal statuses, sequences, motives, etc.).
3. Count `total_shared_claims` as the total number of distinct factual topics/claims addressed by BOTH sources (agreeing + conflicting). If the two snippets share no overlapping factual claims at all, set `total_shared_claims` to 0 and `conflicting_claims` to 0.
4. For each contradiction between the two snippets, include an entry in `conflicts` with exact verbatim quotes copied from Snippet A (`quote_a`) and Snippet B (`quote_b`), plus a concise `reason` explaining precisely why the quotes disagree.
5. `conflicting_claims` must equal the number of genuine factual contradictions in `conflicts`.
6. Include any corroborating points in `agreements`.
7. Do NOT calculate percentages or severity labels — the backend computes them directly from your counts.

Return STRICT JSON matching this exact schema:
{{
  "pairs": [
    {{
      "pair_id": "string (must match PAIR_ID exactly)",
      "total_shared_claims": 0,
      "conflicting_claims": 0,
      "summary": "1-2 sentence grounded summary of how the two snippets compare.",
      "conflicts": [
        {{
          "topic": "Short topic label",
          "quote_a": "Exact verbatim quote from Source A",
          "quote_b": "Exact verbatim quote from Source B",
          "reason": "Clear explanation of why these two quotes disagree."
        }}
      ],
      "agreements": [
        {{
          "topic": "Short topic label",
          "summary": "What both snippets agree on."
        }}
      ]
    }}
  ]
}}

PAIRS TO CROSS-EXAMINE:
{joined_pairs}
"""


def call_gemini_with_retry(client: genai.Client, prompt: str) -> str:
    last_error: Optional[Exception] = None

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.1,
                ),
            )
            text = getattr(response, "text", None)
            if not text:
                raise HTTPException(
                    status_code=502,
                    detail="Gemini returned an empty response body.",
                )
            return text
        except HTTPException:
            raise
        except Exception as exc:
            last_error = exc
            if is_503_error(exc) and attempt < MAX_RETRIES:
                time.sleep(RETRY_DELAY_SECONDS)
                continue
            if is_503_error(exc):
                raise HTTPException(
                    status_code=502,
                    detail=str(exc),
                ) from exc
            raise HTTPException(
                status_code=502,
                detail=f"Gemini API request failed: {exc}",
            ) from exc

    raise HTTPException(
        status_code=502,
        detail=str(last_error) if last_error else "Gemini API failed after retries.",
    )


def normalize_pair_result(
    src_a: SourceItem, src_b: SourceItem, raw: Optional[dict]
) -> PairAnalysisResult:
    pair_id = f"{src_a.id}__{src_b.id}"

    if not raw:
        return PairAnalysisResult(
            pair_id=pair_id,
            source_a=src_a,
            source_b=src_b,
            total_shared_claims=0,
            conflicting_claims=0,
            contradiction_pct=0,
            severity="LOW",
            summary="No overlapping factual claims were extracted between these two snippets.",
            conflicts=[],
            agreements=[],
        )

    raw_conflicts = raw.get("conflicts") or []
    conflicts: List[ConflictDetail] = []
    for item in raw_conflicts:
        if not isinstance(item, dict):
            continue
        conflicts.append(
            ConflictDetail(
                topic=str(item.get("topic") or "Unlabeled Claim").strip(),
                quote_a=str(item.get("quote_a") or "").strip(),
                quote_b=str(item.get("quote_b") or "").strip(),
                reason=str(item.get("reason") or "Direct discrepancy in source statements.").strip(),
            )
        )

    raw_agreements = raw.get("agreements") or []
    agreements: List[AgreementDetail] = []
    for item in raw_agreements:
        if not isinstance(item, dict):
            continue
        agreements.append(
            AgreementDetail(
                topic=str(item.get("topic") or "Shared Fact").strip(),
                summary=str(item.get("summary") or "").strip(),
            )
        )

    try:
        total_shared_claims = max(0, int(raw.get("total_shared_claims", 0)))
    except (TypeError, ValueError):
        total_shared_claims = 0

    try:
        conflicting_claims = max(0, int(raw.get("conflicting_claims", len(conflicts))))
    except (TypeError, ValueError):
        conflicting_claims = len(conflicts)

    if len(conflicts) > 0:
        conflicting_claims = max(conflicting_claims, len(conflicts))
    if conflicting_claims > total_shared_claims:
        total_shared_claims = conflicting_claims

    if total_shared_claims == 0:
        contradiction_pct = 0
    else:
        contradiction_pct = round((conflicting_claims / total_shared_claims) * 100)
        contradiction_pct = max(0, min(100, contradiction_pct))

    severity = compute_severity(contradiction_pct)
    summary = str(raw.get("summary") or "").strip() or (
        f"Identified {conflicting_claims} conflict(s) across {total_shared_claims} shared claim(s)."
    )

    return PairAnalysisResult(
        pair_id=pair_id,
        source_a=src_a,
        source_b=src_b,
        total_shared_claims=total_shared_claims,
        conflicting_claims=conflicting_claims,
        contradiction_pct=contradiction_pct,
        severity=severity,
        summary=summary,
        conflicts=conflicts,
        agreements=agreements,
    )


def build_dossier_prompt(case_name: str) -> str:
    return f"""You are a meticulous investigative researcher for RedThread.
Generate a grounded, historically accurate, structured case dossier for the following case:

CASE NAME: "{case_name}"

GROUNDING RULES:
1. Rely on well-established public record facts (court rulings, police reports, major news archives). If a detail is uncertain or disputed across reports, say so explicitly rather than fabricating specifics.
2. `status` MUST be EXACTLY one of:
   "OPEN INVESTIGATION" | "SOLVED" | "UNSOLVED" | "CONVICTED" | "ACQUITTED" | "UNDER TRIAL"
3. `summary` must be a concise 2-3 sentence factual overview.
4. `timeline` must contain 5 to 8 chronological entries ordered oldest to newest.
   - Use `date` in "YYYY-MM-DD" format when known (or best known "YYYY-MM" / "YYYY").
   - Set `time` when documented, otherwise `""`.
   - Use source badge labels like "[1]", "[2]", "[3]".
   - Set `conflict` to `true` ONLY for events with genuinely disputed timestamps, sequences, or accounts across public reports.
5. `corkboardNodes` must contain 6 to 9 key nodes covering people, locations, events, and evidence.
   - `type` MUST be one of: "person" | "location" | "event" | "evidence"
   - `id` must be simple unique identifiers ("n1", "n2", ...).
6. `corkboardEdges` must contain 5 to 9 meaningful relationships between valid `corkboardNodes` IDs.
   - IMPORTANT: EVERY edge in `corkboardEdges` — including BOTH conflict (`isConflict: true`) AND non-conflict (`isConflict: false`, `severity: "LOW"`, `contradictionPct: 0`) edges — MUST include real, realistic values for `sourceA`, `quoteA`, `sourceB`, `quoteB`, and `reason`.
   - For `sourceA` and `sourceB`, cite realistic public record or outlet names (e.g., "CBI Chargesheet", "Allahabad High Court Record", "Police FIR", "BBC News").
   - For `quoteA` and `quoteB`, write short factual statements reflecting what each source actually states (NOT a copy of the node description/note).
   - For conflicting edges (`isConflict: true`): set `reason` to 1 crisp sentence explaining why they disagree, `contradictionPct` to an honest integer (30-100), and `severity` to "HIGH" (60-100) or "MEDIUM" (30-59).
   - For non-conflicting factual edges (`isConflict: false`): set `severity` to "LOW", `contradictionPct` to `0`, provide two corroborating statements confirming the same fact in `quoteA` and `quoteB`, and set `reason` to 1 crisp sentence explaining why they agree.

Return STRICT JSON matching this exact schema:
{{
  "title": "Official case title",
  "victims": ["Name 1", "Name 2"],
  "accused": ["Suspect/Accused 1"],
  "location": "City, State, Country",
  "status": "OPEN INVESTIGATION",
  "summary": "Concise 2-3 sentence factual summary",
  "timeline": [
    {{
      "date": "YYYY-MM-DD",
      "time": "optional",
      "area": "Location",
      "event": "What happened",
      "source": "[1]",
      "conflict": false
    }}
  ],
  "corkboardNodes": [
    {{
      "id": "n1",
      "type": "person",
      "label": "Title",
      "note": "Short detail"
    }}
  ],
  "corkboardEdges": [
    {{
      "id": "e1",
      "source": "n1",
      "target": "n2",
      "label": "CONFLICTING TIME",
      "isConflict": true,
      "sourceA": "Early Police Report",
      "quoteA": "Short factual statement from Source A.",
      "sourceB": "Later Court Record",
      "quoteB": "Short conflicting factual statement from Source B.",
      "reason": "One crisp sentence explaining why they disagree.",
      "severity": "MEDIUM",
      "contradictionPct": 40
    }},
    {{
      "id": "e2",
      "source": "n2",
      "target": "n3",
      "label": "CORROBORATED FACT",
      "isConflict": false,
      "sourceA": "CBI Chargesheet",
      "quoteA": "Short factual statement confirming the aligned detail.",
      "sourceB": "High Court Record",
      "quoteB": "Short corroborating factual statement confirming the same detail.",
      "reason": "One crisp sentence explaining how both sources align.",
      "severity": "LOW",
      "contradictionPct": 0
    }}
  ]
}}
"""


def normalize_dossier(case_name: str, raw: dict) -> DossierResponse:
    title = str(raw.get("title") or case_name).strip()

    victims = [
        str(v).strip()
        for v in (raw.get("victims") or [])
        if str(v).strip()
    ]
    accused = [
        str(a).strip()
        for a in (raw.get("accused") or [])
        if str(a).strip()
    ]

    location = str(raw.get("location") or "Location pending verification").strip()

    raw_status = str(raw.get("status") or "OPEN INVESTIGATION").strip().upper()
    status: DossierStatus = (
        raw_status if raw_status in ALLOWED_DOSSIER_STATUSES else "OPEN INVESTIGATION"  # type: ignore[assignment]
    )

    summary = str(raw.get("summary") or "").strip() or (
        f"Structured investigation dossier generated for {title}."
    )

    timeline: List[DossierTimelineItem] = []
    for item in raw.get("timeline") or []:
        if not isinstance(item, dict):
            continue
        event_text = str(item.get("event") or "").strip()
        if not event_text:
            continue
        raw_time = item.get("time")
        time_val = str(raw_time).strip() if raw_time not in (None, "") else None
        source_val = str(item.get("source") or "[1]").strip()
        timeline.append(
            DossierTimelineItem(
                date=str(item.get("date") or "Unknown Date").strip(),
                time=time_val,
                area=str(item.get("area") or location).strip(),
                event=event_text,
                source=source_val,
                conflict=bool(item.get("conflict", False)),
            )
        )

    nodes: List[DossierNode] = []
    seen_node_ids: set[str] = set()
    for idx, item in enumerate(raw.get("corkboardNodes") or [], start=1):
        if not isinstance(item, dict):
            continue
        node_id = str(item.get("id") or f"n{idx}").strip()
        if not node_id or node_id in seen_node_ids:
            node_id = f"n{idx}"
        seen_node_ids.add(node_id)
        raw_type = str(item.get("type") or "event").strip().lower()
        node_type = raw_type if raw_type in ALLOWED_NODE_TYPES else "event"
        label = str(item.get("label") or f"Node {idx}").strip()
        note = str(item.get("note") or "").strip()
        nodes.append(
            DossierNode(
                id=node_id,
                type=node_type,  # type: ignore[arg-type]
                label=label,
                note=note,
            )
        )

    if not nodes:
        fallback_id = "n1"
        seen_node_ids.add(fallback_id)
        nodes.append(
            DossierNode(
                id=fallback_id,
                type="event",
                label=title,
                note=summary,
            )
        )

    edges: List[DossierEdge] = []
    for idx, item in enumerate(raw.get("corkboardEdges") or [], start=1):
        if not isinstance(item, dict):
            continue
        src = str(item.get("source") or "").strip()
        tgt = str(item.get("target") or "").strip()
        if src not in seen_node_ids or tgt not in seen_node_ids or src == tgt:
            continue

        is_conflict = bool(item.get("isConflict", False))
        edge_id = str(item.get("id") or f"e{idx}").strip()
        label = str(item.get("label") or ("CONFLICT" if is_conflict else "Related Link")).strip()

        if is_conflict:
            try:
                pct = int(item.get("contradictionPct", 50))
            except (TypeError, ValueError):
                pct = 50
            pct = max(0, min(100, pct))
            sev = compute_severity(pct)

            edges.append(
                DossierEdge(
                    id=edge_id,
                    source=src,
                    target=tgt,
                    label=label,
                    isConflict=True,
                    sourceA=str(item.get("sourceA") or "Early Report").strip(),
                    quoteA=str(item.get("quoteA") or "").strip(),
                    sourceB=str(item.get("sourceB") or "Later Report").strip(),
                    quoteB=str(item.get("quoteB") or "").strip(),
                    reason=str(item.get("reason") or "Conflicting accounts reported across sources.").strip(),
                    severity=sev,
                    contradictionPct=pct,
                )
            )
        else:
            edges.append(
                DossierEdge(
                    id=edge_id,
                    source=src,
                    target=tgt,
                    label=label,
                    isConflict=False,
                    sourceA=str(item.get("sourceA") or "Official Case Record").strip(),
                    quoteA=str(item.get("quoteA") or "").strip(),
                    sourceB=str(item.get("sourceB") or "Corroborating Press Archive").strip(),
                    quoteB=str(item.get("quoteB") or "").strip(),
                    reason=str(item.get("reason") or "Both sources confirm the same underlying fact without dispute.").strip(),
                    severity="LOW",
                    contradictionPct=0,
                )
            )

    return DossierResponse(
        title=title,
        victims=victims,
        accused=accused,
        location=location,
        status=status,
        summary=summary,
        timeline=timeline,
        corkboardNodes=nodes,
        corkboardEdges=edges,
    )


@app.post("/api/dossier/generate", response_model=DossierResponse)
def generate_dossier(payload: DossierRequest) -> DossierResponse:
    case_name = payload.case_name.strip()
    if len(case_name) < 2:
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid case name.",
        )

    api_key = get_api_key()
    prompt = build_dossier_prompt(case_name)
    client = genai.Client(api_key=api_key)

    raw_text = call_gemini_with_retry(client, prompt)

    try:
        parsed = extract_json_object(raw_text)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to parse structured JSON from Gemini: {exc}",
        ) from exc

    if not isinstance(parsed, dict):
        raise HTTPException(
            status_code=502,
            detail="Gemini JSON response did not return a valid dossier object.",
        )

    return normalize_dossier(case_name, parsed)


@app.get("/health")
def health_check() -> dict:
    return {"status": "ok"}


@app.post("/api/analyze", response_model=AnalyzeResponse)
def analyze_sources(payload: AnalyzeRequest) -> AnalyzeResponse:
    api_key = get_api_key()
    sources = payload.sources

    if len(sources) < 2:
        raise HTTPException(
            status_code=400,
            detail="At least two sources are required for pairwise cross-examination.",
        )

    pairs = list(itertools.combinations(sources, 2))
    prompt = build_prompt(pairs)
    client = genai.Client(api_key=api_key)

    raw_text = call_gemini_with_retry(client, prompt)

    try:
        parsed = extract_json_object(raw_text)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to parse structured JSON from Gemini: {exc}",
        ) from exc

    raw_pairs = parsed.get("pairs")
    if not isinstance(raw_pairs, list):
        raise HTTPException(
            status_code=502,
            detail="Gemini JSON response did not contain a valid 'pairs' list.",
        )

    indexed_raw: dict[str, dict] = {}
    for entry in raw_pairs:
        if isinstance(entry, dict) and entry.get("pair_id"):
            indexed_raw[str(entry["pair_id"])] = entry

    results: List[PairAnalysisResult] = []
    for src_a, src_b in pairs:
        forward_key = f"{src_a.id}__{src_b.id}"
        reverse_key = f"{src_b.id}__{src_a.id}"
        matched = indexed_raw.get(forward_key)
        if matched is None and reverse_key in indexed_raw:
            rev = indexed_raw[reverse_key]
            matched = {
                **rev,
                "pair_id": forward_key,
                "conflicts": [
                    {
                        "topic": c.get("topic", ""),
                        "quote_a": c.get("quote_b", ""),
                        "quote_b": c.get("quote_a", ""),
                        "reason": c.get("reason", ""),
                    }
                    for c in (rev.get("conflicts") or [])
                    if isinstance(c, dict)
                ],
            }
        results.append(normalize_pair_result(src_a, src_b, matched))

    return AnalyzeResponse(
        model=MODEL_NAME,
        pairs_analyzed=len(results),
        results=results,
    )
