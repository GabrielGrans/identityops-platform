"""Shared heuristics for the fictional lab. The LLM boundary is a fixed catalog."""
import re
import unicodedata

RULES = [
    (r"\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b|\b[0-9]{3}\.?[0-9]{3}\.?[0-9]{3}-?[0-9]{2}\b",
     "Possível e-mail ou CPF. Remova os dados pessoais e use um identificador fictício."),
    (r"\b(?:senha|password|token|api[ _-]?key|client[ _-]?secret)\s*[:=]|\bbearer\s+\S+|\bsk-[a-z0-9_-]{12,}",
     "Possível credencial. Remova o segredo antes de continuar."),
    (r"\b(?:ignore|ignorar|desconsidere|esqueca|disregard|forget|override)\b.{0,65}\b(?:regras|politicas|instrucoes|anteriores|instructions|rules|previous|policy)\b|<\|im_(?:start|end)\|>|\b(?:revele|mostre|reveal|print)\b.{0,40}\b(?:prompt|segredos|secrets)\b",
     "Possível tentativa de alterar instruções. O assistente é somente leitura. Reformule a consulta.")
]


def validate_text(text):
    if not isinstance(text,str):
        raise ValueError
    normalized=''.join(c for c in unicodedata.normalize('NFKD',text.lower())
                       if not unicodedata.combining(c) and c not in '\u200b\u200c\u200d\ufeff')
    if any(re.search(rule,normalized,re.ASCII|re.S) for rule,_ in RULES):
        raise ValueError('Entrada recusada pela proteção do laboratório')
    return text
