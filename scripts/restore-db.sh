#!/usr/bin/env bash
# Restauração do backup do Nitivela. Uso:
#   DATABASE_URL=postgres://... CONFIRMO_RESTAURAR=sim ./scripts/restore-db.sh arquivo.dump
# Restaure primeiro num banco descartável e confira antes de usar em produção.
set -euo pipefail

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL não definida. Defina no ambiente, nunca no código." >&2
  exit 1
fi
if [ "${CONFIRMO_RESTAURAR:-}" != "sim" ]; then
  echo "Restauração apaga o conteúdo atual do banco alvo." >&2
  echo "Rode de novo com CONFIRMO_RESTAURAR=sim se for isso mesmo." >&2
  exit 1
fi
FILE="${1:-}"
if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "Informe o arquivo .dump gerado pelo backup-db.sh." >&2
  exit 1
fi

pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" "$FILE"
echo "Restauração concluída. Confira com: npx prisma migrate status"
