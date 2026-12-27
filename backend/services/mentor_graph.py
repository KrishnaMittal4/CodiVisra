"""
AlgoMentor AI — LangGraph Mentor Orchestrator (Ask & Animate Pipeline)
Orchestrates intent parsing, Phase 2 learner weakness awareness, LLM/curated
code generation, live trace execution, and conditional failure coaching.
"""
from __future__ import annotations

from typing import Any, Dict, Optional
from langgraph.graph import END, StateGraph

from learning.store import learning_store
from schemas.ai import CodeVisualizationRequest
from services.ai_service import ai_service
from services.mentor_animate import (
    _DSA_TEMPLATES,
    _SESSION_STATE,
    _ask_llm_solution,
    _detect_language_intent,
    _extract_code_block,
    _extract_input_and_target,
    _match_template,
)
from services.rag_service import rag_service


def _understand_intent_node(state: Dict[str, Any]) -> Dict[str, Any]:
    query = state["query"]
    req_lang = state.get("language", "python").lower()
    if req_lang not in ("python", "cpp", "java"):
        req_lang = "python"
    lang = _detect_language_intent(query, req_lang)
    q_inp, q_tgt = _extract_input_and_target(query)
    session_id = state.get("session_id", "mentor-chat")
    prev_state = _SESSION_STATE.get(session_id, {})

    same_lang = prev_state.get("language", lang) == lang
    code = state.get("code") if same_lang else None

    return {
        **state,
        "language": lang,
        "q_inp": q_inp,
        "q_tgt": q_tgt,
        "prev_state": prev_state,
        "code": code,
        "input_data": q_inp or state.get("input_data") or prev_state.get("input_data"),
        "target": q_tgt if q_tgt is not None else (state.get("target") if state.get("target") is not None else prev_state.get("target")),
    }


def _check_learner_profile_node(state: Dict[str, Any]) -> Dict[str, Any]:
    """Read Phase 2 mistake memory & weaknesses to personalize mentor responses."""
    weakness_note: Optional[str] = None
    try:
        weaknesses = learning_store.get_weaknesses() or []
        if weaknesses:
            top = weaknesses[0]
            w_title = top.get("title") or top.get("error_category") or top.get("concept")
            if w_title:
                weakness_note = f"Learner Profile Note: Watch out for **{w_title}** (recurring pattern in your recent attempts)."
    except Exception:
        weakness_note = None
    return {**state, "weakness_note": weakness_note}


async def _generate_solution_or_hint_node(state: Dict[str, Any]) -> Dict[str, Any]:
    query = state["query"]
    lang = state["language"]
    mode = state.get("mode", "solution")
    session_id = state.get("session_id", "mentor-chat")
    prev_state = state.get("prev_state", {})
    sol_code = state.get("code")
    inp = state.get("input_data")
    tgt = state.get("target")
    alg_name = prev_state.get("algorithm_name") or "AI Mentor Walkthrough"
    provider_used = "rag-deterministic"
    matched_key: Optional[str] = None
    answer = ""

    if mode == "socratic":
        rag_res = await rag_service.explain_with_rag(
            query=query,
            session_id=session_id,
            code=sol_code,
            mode="socratic",
        )
        answer = rag_res.get("answer") or "Think about the loop invariant and boundary conditions."
        provider_used = rag_res.get("provider_used", "rag-deterministic")
        alg_name = rag_res.get("active_topic") or "Socratic Guide"
        if not sol_code:
            sol_code = _extract_code_block(answer)
    else:
        effective_query = query
        if prev_state.get("algorithm_name") and len(query.split()) <= 8 and not _match_template(query):
            effective_query = f"For {prev_state['algorithm_name']}: {query}"

        llm_res = await _ask_llm_solution(effective_query, lang)
        if llm_res and llm_res.get("code"):
            answer = str(llm_res.get("answer") or "")
            sol_code = str(llm_res["code"])
            alg_name = str(llm_res.get("algorithm_name") or alg_name)
            inp = state.get("q_inp") or llm_res.get("input_data") or inp or "2, 7, 11, 15"
            tgt = state.get("q_tgt") if state.get("q_tgt") is not None else (llm_res.get("target") if llm_res.get("target") is not None else tgt)
            provider_used = str(llm_res.get("provider_used") or "llm")
        else:
            matched = _match_template(query)
            if not matched and prev_state.get("template_key") in _DSA_TEMPLATES:
                matched = (prev_state["template_key"], _DSA_TEMPLATES[prev_state["template_key"]])

            if matched:
                matched_key, tmpl = matched
                lang_label = {"python": "Python", "cpp": "C++", "java": "Java"}[lang]
                answer = f"**{tmpl['algorithm_name']} ({lang_label})**\n\n{tmpl['answer']}"
                sol_code = tmpl["code"].get(lang, tmpl["code"]["python"])
                alg_name = tmpl["algorithm_name"]
                inp = state.get("q_inp") or tmpl["input_data"]
                tgt = state.get("q_tgt") if state.get("q_tgt") is not None else tmpl["target"]
                provider_used = "algomentor-curated"
            else:
                rag_res = await rag_service.explain_with_rag(
                    query=effective_query,
                    session_id=session_id,
                    code=sol_code,
                    mode="solution",
                )
                answer = rag_res.get("answer") or "Here is a step-by-step trace of the requested pattern."
                provider_used = rag_res.get("provider_used", "rag-deterministic")
                sol_code = sol_code or _extract_code_block(answer) or _DSA_TEMPLATES["binary_search"]["code"][lang]
                inp = inp or "3, 7, 12, 19, 24, 31"
                tgt = tgt if tgt is not None else 19

    _SESSION_STATE[session_id] = {
        "template_key": matched_key or prev_state.get("template_key"),
        "algorithm_name": alg_name,
        "language": lang,
        "input_data": inp or "2, 7, 11, 15",
        "target": tgt,
    }

    return {
        **state,
        "answer": answer,
        "code": sol_code,
        "algorithm_name": alg_name,
        "input_data": inp or "2, 7, 11, 15",
        "target": tgt,
        "provider_used": provider_used,
    }


async def _execute_and_trace_node(state: Dict[str, Any]) -> Dict[str, Any]:
    sol_code = state.get("code")
    trace_data = None
    if sol_code and str(sol_code).strip():
        try:
            vis = await ai_service.visualize_code(
                CodeVisualizationRequest(
                    code=sol_code,
                    language=state["language"],
                    input_data=state.get("input_data") or "2, 7, 11, 15",
                    target=state.get("target"),
                    algorithm_name=state.get("algorithm_name") or "AI Mentor Walkthrough",
                )
            )
            trace_data = vis.model_dump() if hasattr(vis, "model_dump") else vis.dict()
        except Exception:
            trace_data = None
    return {**state, "trace": trace_data}


def _trace_health_router(state: Dict[str, Any]) -> str:
    trace = state.get("trace") or {}
    if trace.get("trace_mode") == "failure" or trace.get("terminated") is False or trace.get("warnings"):
        return "failure_coach"
    return "enrich_steps"


def _failure_coach_node(state: Dict[str, Any]) -> Dict[str, Any]:
    trace = state.get("trace") or {}
    warnings = trace.get("warnings") or []
    warn_text = warnings[0] if warnings else "Execution stalled or raised a runtime error."
    answer = state.get("answer", "")
    answer += f"\n\n⚠ **Failure Trace Detected:** {warn_text}\nUse the step timeline on the right to inspect the exact line where the invariant broke."
    return {**state, "answer": answer}


def _enrich_steps_node(state: Dict[str, Any]) -> Dict[str, Any]:
    answer = state.get("answer", "")
    weakness_note = state.get("weakness_note")
    if weakness_note:
        answer = f"{answer}\n\n💡 {weakness_note}"
    return {**state, "answer": answer}


def build_mentor_graph() -> Any:
    builder = StateGraph(dict)
    builder.add_node("understand_intent", _understand_intent_node)
    builder.add_node("check_learner_profile", _check_learner_profile_node)
    builder.add_node("generate_solution_or_hint", _generate_solution_or_hint_node)
    builder.add_node("execute_and_trace", _execute_and_trace_node)
    builder.add_node("failure_coach", _failure_coach_node)
    builder.add_node("enrich_steps", _enrich_steps_node)

    builder.set_entry_point("understand_intent")
    builder.add_edge("understand_intent", "check_learner_profile")
    builder.add_edge("check_learner_profile", "generate_solution_or_hint")
    builder.add_edge("generate_solution_or_hint", "execute_and_trace")
    builder.add_conditional_edges(
        "execute_and_trace",
        _trace_health_router,
        {"failure_coach": "failure_coach", "enrich_steps": "enrich_steps"},
    )
    builder.add_edge("failure_coach", END)
    builder.add_edge("enrich_steps", END)
    return builder.compile()


mentor_graph = build_mentor_graph()
