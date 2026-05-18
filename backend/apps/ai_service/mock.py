"""
Mock AI Service — Field Intelligence Engine
Simulates an LLM-based visit analysis system using deterministic keyword rules.
Designed with a clean service abstraction so it can be swapped with a real
LLM (e.g., OpenAI, Gemini) by replacing only this module.
"""


class AIService:
    # Keyword → risk score contribution
    NEGATIVE_KEYWORDS = {
        "angry": 5, "furious": 5, "refused": 5, "cancel": 5,
        "failed": 4, "refund": 4, "complaint": 4, "escalate": 4,
        "issue": 3, "delay": 3, "problem": 3, "dissatisfied": 3,
        "rescheduled": 2, "unavailable": 2, "absent": 2,
    }

    POSITIVE_KEYWORDS = {
        "success": -2, "completed": -2, "satisfied": -2,
        "happy": -2, "resolved": -2, "agreed": -1, "good": -1,
    }

    @classmethod
    def analyze_notes(cls, notes: str) -> dict:
        notes_lower = notes.lower()

        # Score computation
        neg_hits = {w: v for w, v in cls.NEGATIVE_KEYWORDS.items() if w in notes_lower}
        pos_hits = {w: v for w, v in cls.POSITIVE_KEYWORDS.items() if w in notes_lower}
        score = sum(neg_hits.values()) + sum(pos_hits.values())
        score = max(0, score)  # floor at 0

        # Risk classification
        if score >= 7:
            risk_flag = "HIGH"
            action = (
                "Immediate escalation required. Team Lead must follow up within 24 hours. "
                "Consider client call or site revisit."
            )
        elif score >= 3:
            risk_flag = "MEDIUM"
            action = (
                "Monitor closely. Schedule a check-in call within 48 hours. "
                "Document any unresolved issues."
            )
        else:
            risk_flag = "LOW"
            action = "No immediate action required. Standard follow-up schedule applies."

        # Build rich summary
        keyword_detail = ""
        if neg_hits:
            keyword_detail += f" Negative indicators detected: [{', '.join(neg_hits.keys())}]."
        if pos_hits:
            keyword_detail += f" Positive indicators noted: [{', '.join(pos_hits.keys())}]."
        if not neg_hits and not pos_hits:
            keyword_detail = " No strong sentiment indicators found."

        summary = (
            f"Field visit report analyzed. Note length: {len(notes)} characters. "
            f"Risk score computed: {score}/15.{keyword_detail} "
            f"Overall risk assessment: {risk_flag}."
        )

        return {
            "ai_summary": summary,
            "risk_score": score,
            "risk_flag": risk_flag,
            "suggested_action": action,
        }
