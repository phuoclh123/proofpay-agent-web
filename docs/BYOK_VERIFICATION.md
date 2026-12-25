# BYOK verification — build proofpay-agent-web/2026-12-25-v5.3
Implemented: configurable OpenAI-compatible router base URL + model, session-only key, clear-key, Test BYOK connection button, structured plan validation, key never sent to peer/receipt/log (tests H/L/M with stubbed router incl. 401 + key-marker absence).
NOT VERIFIED: no real router/credential test has been run (no credential provided). LLM_DEFAULT NOT_IMPLEMENTED; no key = DETERMINISTIC_FALLBACK, explicitly not LLM.
