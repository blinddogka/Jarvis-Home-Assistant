"""Per-request read-only guard using HA's actual current user message.

    Core 2026.10.1 chat-log context is deliberately isolated here. Failure to
    obtain the current user text removes the write tool, never grants it.
"""
import re
from unicodedata import normalize

def folded(text):
    return "".join(c for c in normalize("NFD", text.casefold()) if not 0x300 <= ord(c) <= 0x36f)

ENERGY_WORDS = re.compile(r"fogyaszt|energia|teljesitmeny|kilowatt|\bwatt|\bkwh\b|konnektor|aram|asztal|mennyit|mennyi|mekkora|hany|tobbet|kevesebbet")
DATE_WORDS = re.compile(r"\bma\b|\bnap\w*|tegnap|tegnapelott|\bhet(en|i|ben)?\b|honap|tavaly|iden|ilyenkor|ehhez kepest|ahhoz kepest|januar|februar|marcius|aprilis|majus|junius|julius|augusztus|szeptember|oktober|november|december")
QUESTION = re.compile(r"^(mi\b|mit\b|mikor\b|hogyan\b|miert\b)|\?")
LIGHT_INTENT = re.compile(r"kapcs|hangulatvilagitas|munkafeny|fokusz|piheno|hatterfeny|sotet|feny|vilagitas|led")

def read_only_text(text):
    text = folded(text.strip())
    if text.startswith("es "):
        text = text[3:].strip()
    if not text or ENERGY_WORDS.search(text):
        return True
    return bool((DATE_WORDS.search(text) or QUESTION.search(text)) and not LIGHT_INTENT.search(text))

def current_user_text():
    try:
        from homeassistant.components.conversation.chat_log import current_chat_log
        chat_log = current_chat_log.get()
        if chat_log is None:
            return None
        for content in reversed(chat_log.content):
            if content.role == "user":
                return content.content if isinstance(content.content, str) else None
    except (ImportError, AttributeError, LookupError):
        return None
    return None

class RequestGuard:
    def __init__(self):
        self.text = current_user_text()
        self.read_only = self.text is None or read_only_text(self.text)

    def permits_apply(self):
        # Recheck the actual current text; an old API instance is not authority.
        current = current_user_text()
        return not self.read_only and current == self.text and current is not None and not read_only_text(current)

    def consume_energy(self):
        self.read_only = True
