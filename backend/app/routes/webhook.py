import hashlib
import hmac
from fastapi import APIRouter, Request, HTTPException, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.config import settings
from app.sync_service import sincronizar_item

router = APIRouter()


def validar_assinatura(payload_bytes: bytes, assinatura_recebida: str) -> bool:
    """
    Confere se o webhook realmente veio da Pluggy, calculando o HMAC do corpo
    da requisição com o segredo configurado e comparando com o header recebido.
    Ver documentação da Pluggy para o nome exato do header de assinatura.
    """
    if not settings.PLUGGY_WEBHOOK_SECRET:
        return False  # sem segredo configurado, recusa tudo (fail-closed)

    esperado = hmac.new(
        settings.PLUGGY_WEBHOOK_SECRET.encode(),
        payload_bytes,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(esperado, assinatura_recebida or "")


@router.post("/pluggy/webhook")
async def receber_webhook(request: Request, db: Session = Depends(get_db)):
    body_bytes = await request.body()
    assinatura = request.headers.get("X-Pluggy-Signature", "")

    if not validar_assinatura(body_bytes, assinatura):
        raise HTTPException(status_code=401, detail="Assinatura inválida")

    payload = await request.json()
    evento = payload.get("event")
    item_id = payload.get("itemId")

    if not item_id:
        raise HTTPException(status_code=400, detail="itemId ausente no payload")

    if evento in ("item/updated", "transactions/created", "transactions/updated"):
        if item_id == settings.ITEM_ID_INTER:
            banco_nome = "Inter"
        elif item_id == settings.ITEM_ID_NUBANK:
            banco_nome = "Nubank"
        else:
            raise HTTPException(status_code=400, detail="itemId não reconhecido")
        await sincronizar_item(db, item_id, banco_nome, origem="webhook")

    return {"status": "recebido"}
