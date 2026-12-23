# IdentityOps 2.0.0 Beta 3

Esta versão acrescenta um laboratório de governança de identidades ao monitoramento do Microsoft Entra ID.

- Triagem de solicitações com classificação de intenção e revisão humana.
- Recertificação de acessos, conflitos de funções e simulações de admissão, mudança de área e desligamento.
- Anomalias de acesso, indicadores de atendimento e evidências em JSON.

## Como testar

**Demonstração sem instalação** — Baixe o arquivo IdentityOps-Lab.html e abra no Chrome ou Edge. Os dados são fictícios e as decisões ficam na sessão. Exporte as evidências antes de sair.

**Windows x64** — O instalador inclui a interface. A API e o PostgreSQL devem ser iniciados separadamente. Consulte o [guia de instalação](https://github.com/GabrielGrans/identityops-platform/blob/v2.0.0-beta.3/docs/WINDOWS.md).

**Modelo local e histórico SQLite** — Requerem o iniciador Python e o modelo configurado conforme o [guia do laboratório](https://github.com/GabrielGrans/identityops-platform/blob/v2.0.0-beta.3/lab/README.md). Os pesos não são distribuídos nesta release.

O laboratório não modifica permissões reais. Os arquivos publicados têm somas de verificação em SHA256SUMS.

## English

This prerelease adds simulated IAM triage, access certification, lifecycle reviews and anomaly metrics. Open IdentityOps-Lab.html in a browser for an offline demo. The Windows x64 client requires a separate API and PostgreSQL. Local inference requires additional setup. No live access changes are performed.
