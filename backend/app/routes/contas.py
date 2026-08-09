import secrets
from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Conta, Transacao
from app.config import settings
from app.sync_service import sincronizar_tudo

router = APIRouter()


def verificar_token(authorization: str = Header(None)):
    """Protege os endpoints com um token simples definido no .env (API_ACCESS_TOKEN)."""
    expected = settings.API_ACCESS_TOKEN
    provided = authorization.removeprefix("Bearer ").strip() if authorization else ""
    if not expected:
        raise HTTPException(status_code=503, detail="API_ACCESS_TOKEN não configurado")
    if not authorization or not secrets.compare_digest(provided, expected):
        raise HTTPException(status_code=401, detail="Não autorizado")


@router.get("/contas")
def get_contas(db: Session = Depends(get_db), _=Depends(verificar_token)):
    contas = db.query(Conta).all()
    return [
        {
            "id": c.id,
            "banco": c.banco,
            "tipo": c.tipo,
            "nome": c.nome,
            "saldo": c.saldo,
            "limite_credito": c.limite_credito,
            "atualizado_em": c.atualizado_em,
        }
        for c in contas
    ]


@router.get("/transacoes")
def get_transacoes(conta_id: int | None = None, db: Session = Depends(get_db), _=Depends(verificar_token)):
    query = db.query(Transacao)
    if conta_id:
        query = query.filter(Transacao.conta_id == conta_id)
    transacoes = query.order_by(Transacao.data.desc()).limit(500).all()
    return [
        {
            "id": t.id,
            "conta_id": t.conta_id,
            "descricao": t.descricao,
            "valor": t.valor,
            "data": t.data,
            "categoria": t.categoria,
            "parcela_atual": t.parcela_atual,
            "parcela_total": t.parcela_total,
        }
        for t in transacoes
    ]


@router.post("/sync")
async def sync_manual(db: Session = Depends(get_db), _=Depends(verificar_token)):
    """Dispara uma sincronização manual (útil pra testar antes do webhook estar configurado)."""
    await sincronizar_tudo(db, origem="manual")
    return {"status": "ok"}
