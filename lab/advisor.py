"""Local k-nearest-neighbors example for synthetic review campaigns only."""
from collections import Counter

# Disabled, incompatible roles, days since use, synthetic reviewer label.
CASES = [
    (1, 0, 1, "Revogar"), (1, 0, 30, "Revogar"), (1, 0, 145, "Revogar"),
    (0, 1, 2, "Revogar"), (0, 1, 44, "Revogar"), (0, 1, 125, "Revogar"),
    (0, 0, 1, "Manter"), (0, 0, 9, "Manter"), (0, 0, 20, "Manter"),
    (0, 0, 38, "Manter"), (0, 0, 54, "Revisar"), (0, 0, 72, "Manter"),
    (0, 0, 85, "Revisar"), (0, 0, 100, "Revisar"), (0, 0, 120, "Revogar"),
    (0, 0, 160, "Revisar"), (0, 0, 180, "Revogar"),
]


def recommend(active, conflicts, days):
    """Rank synthetic examples by weighted Manhattan distance, then apply policy."""
    def distance(case):
        disabled, incompatible, age, _ = case
        return (2 * abs(disabled - int(not active)) +
                2 * abs(incompatible - int(bool(conflicts))) +
                abs(age - min(days, 180)) / 180)

    neighbors = sorted(CASES, key=distance)[:3]
    votes = Counter(row[3] for row in neighbors)
    label, count = votes.most_common(1)[0]
    prediction = label if count >= 2 else "Revisar"
    action = prediction
    if not active:
        action = "Revogar"
        reason = "A conta está desabilitada e ainda tem esta permissão. Confirme o desligamento ou o motivo da suspensão."
    elif conflicts:
        action = "Revogar"
        reason = f"{', '.join(conflicts)} impede acumular as duas funções. Revise com o gestor qual atribuição deve permanecer."
    elif days >= 90 or prediction == "Revisar":
        action = "Revisar"
        reason = f"Último uso há {days} dias. Confirme se a atividade é sazonal e solicite evidência da necessidade atual."
    elif prediction == "Manter":
        reason = f"Uso há {days} dias, conta ativa e nenhum conflito detectado na matriz. Confirme se a função ainda exige a permissão."
    else:
        reason = "Os exemplos semelhantes favorecem revogação. Valide a necessidade do acesso com o gestor."
    return dict(model="knn-iga-v1", synthetic=True, prediction=prediction, votes=dict(votes),
                neighbor_days=[n[2] for n in neighbors], action=action, reason=reason)
