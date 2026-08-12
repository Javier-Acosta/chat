# MCP App Chat

El servidor MCP local expone las operaciones administrativas de App Chat a un cliente compatible con MCP.

## Requisitos

- Node.js 22.
- Las variables `NEXT_PUBLIC_POCKETBASE_URL`, `POCKETBASE_ADMIN_EMAIL` y `POCKETBASE_ADMIN_PASSWORD` configuradas en `.env.local`.

## Ejecución

```powershell
npm run mcp
```

El servidor usa `stdio`: no abre un puerto ni expone credenciales en la red.

## Herramientas

- `pocketbase_status`
- `list_computers`, `create_computer`, `update_computer`
- `list_messages`, `send_message`, `mark_message_read`
- `list_audit_events`
- `ensure_pocketbase_schema`

`ensure_pocketbase_schema` conserva los registros existentes. No se incluye ninguna herramienta de borrado masivo.
