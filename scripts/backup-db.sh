#!/usr/bin/env bash
# Backup do banco do Nitivela. Uso:
#   DATABASE_URL=postgres://... ./scripts/backup-db.sh [pasta-destino]
# Nenhuma credencial fica no código: a URL vem do ambiente.
set -euo pipefail

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL não definida. Defina no ambiente, nunca no código." >&2
  exit 1
fi

DEST="${1:-./backups}"
mkdir -p "$DEST"
FILE="$DEST/nitivela-$(date +%Y%m%d-%H%M%S).dump"

pg_dump --format=custom --no-owner --file="$FILE" "$DATABASE_URL"
echo "Backup gravado em $FILE"
echo "Guarde uma cópia fora do servidor do banco, com acesso restrito."
