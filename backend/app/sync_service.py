"""
L?gica de sincroniza??o: busca dados na Pluggy e grava/atualiza no banco local.
Usado tanto pelo endpoint manual quanto pelo webhook.
"""
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app import pluggy_client
from app.models import Conta, Transacao, SyncLog
from app.config import settings


def _upsert_conta(db: Session, conta_p: dict, item_id: str, banco_nome: str) -> Conta:
    conta = db.query(Conta).filter_by(pluggy_account_id=conta_p["id"]).first()
    if not conta:
        conta = Conta(pluggy_account_id=conta_p["id"])
        db.add(conta)

    conta.pluggy_item_id = item_id
    conta.banco = banco_nome
    conta.tipo = conta_p.get("type")
    conta.nome = conta_p.get("name")
    conta.saldo = conta_p.get("balance", 0.0)
    if conta_p.get("creditData"):
        conta.limite_credito = conta_p["creditData"].get("creditLimit")
    conta.atualizado_em = datetime.utcnow()
    db.flush()
    return conta


def _upsert_transacao(db: Session, conta_id: int, transacao_p: dict) -> None:
    trans = db.query(Transacao).filter_by(pluggy_transaction_id=transacao_p["id"]).first()
    if not trans:
        trans = Transacao(pluggy_transaction_id=transacao_p["id"])
        db.add(trans)

    trans.conta_id = conta_id
    trans.descricao = transacao_p.get("description")
    trans.valor = transacao_p.get("amount")
    trans.data = datetime.fromisoformat(transacao_p["date"].replace("Z", "+00:00"))
    trans.categoria = transacao_p.get("category")
    installments = transacao_p.get("creditCardMetadata") or {}
    trans.parcela_atual = installments.get("installmentNumber")
    trans.parcela_total = installments.get("totalInstallments")


async def sincronizar_item(db: Session, item_id: str, banco_nome: str, origem: str = "manual"):
    try:
        await pluggy_client.atualizar_item(item_id)
        contas_pluggy = await pluggy_client.listar_contas(item_id)

        for conta_p in contas_pluggy:
            conta = _upsert_conta(db, conta_p, item_id, banco_nome)
            transacoes_p = await pluggy_client.listar_transacoes(conta_p["id"])
            for t in transacoes_p:
                _upsert_transacao(db, conta.id, t)

        db.add(SyncLog(origem=origem, sucesso=True, mensagem=f"item {item_id} sincronizado"))
        db.commit()

    except Exception as e:
        db.rollback()
        db.add(SyncLog(origem=origem, sucesso=False, mensagem=str(e)))
        db.commit()
        raise


def _contas_demo() -> list[dict]:
    return [
        {
            "id": "demo-inter-conta",
            "type": "BANK",
            "name": "Conta Corrente",
            "balance": 4825.37,
        },
        {
            "id": "demo-nubank-credito",
            "type": "CREDIT",
            "name": "Cart?o Nubank",
            "balance": -1386.42,
            "creditData": {"creditLimit": 5000.0},
        },
    ]


def _transacoes_demo(account_id: str) -> list[dict]:
    now = datetime.now(timezone.utc)
    if account_id == "demo-inter-conta":
        return [
            {
                "id": "demo-tx-inter-salario",
                "description": "Sal?rio",
                "amount": 7200.0,
                "date": (now - timedelta(days=5)).isoformat().replace("+00:00", "Z"),
                "category": "INCOME",
            },
            {
                "id": "demo-tx-inter-aluguel",
                "description": "Aluguel",
                "amount": -1850.0,
                "date": (now - timedelta(days=3)).isoformat().replace("+00:00", "Z"),
                "category": "HOUSING",
            },
            {
                "id": "demo-tx-inter-supermercado",
                "description": "Supermercado Zona Sul",
                "amount": -324.63,
                "date": (now - timedelta(days=1)).isoformat().replace("+00:00", "Z"),
                "category": "GROCERIES",
            },
        ]

    return [
        {
            "id": "demo-tx-nubank-streaming",
            "description": "Streaming",
            "amount": -55.9,
            "date": (now - timedelta(days=8)).isoformat().replace("+00:00", "Z"),
            "category": "ENTERTAINMENT",
            "creditCardMetadata": {"installmentNumber": 1, "totalInstallments": 1},
        },
        {
            "id": "demo-tx-nubank-notebook",
            "description": "Notebook parcelado",
            "amount": -249.9,
            "date": (now - timedelta(days=2)).isoformat().replace("+00:00", "Z"),
            "category": "SHOPPING",
            "creditCardMetadata": {"installmentNumber": 4, "totalInstallments": 10},
        },
        {
            "id": "demo-tx-nubank-restaurante",
            "description": "Restaurante",
            "amount": -92.5,
            "date": (now - timedelta(hours=12)).isoformat().replace("+00:00", "Z"),
            "category": "FOOD",
            "creditCardMetadata": {"installmentNumber": 1, "totalInstallments": 1},
        },
    ]


async def sincronizar_demo(db: Session, origem: str = "manual"):
    try:
        demos = [
            ("demo-inter", "Inter", _contas_demo()[0]),
            ("demo-nubank", "Nubank", _contas_demo()[1]),
        ]
        for item_id, banco_nome, conta_p in demos:
            conta = _upsert_conta(db, conta_p, item_id, banco_nome)
            for t in _transacoes_demo(conta_p["id"]):
                _upsert_transacao(db, conta.id, t)

        db.add(SyncLog(origem=origem, sucesso=True, mensagem="dados demo sincronizados"))
        db.commit()
    except Exception as e:
        db.rollback()
        db.add(SyncLog(origem=origem, sucesso=False, mensagem=str(e)))
        db.commit()
        raise


async def sincronizar_tudo(db: Session, origem: str = "manual"):
    if settings.DEMO_MODE:
        await sincronizar_demo(db, origem)
        return

    if not settings.ITEM_ID_INTER and not settings.ITEM_ID_NUBANK:
        raise RuntimeError(
            "Nenhum item configurado. Preencha ITEM_ID_INTER e/ou ITEM_ID_NUBANK no .env."
        )
    if settings.ITEM_ID_INTER:
        await sincronizar_item(db, settings.ITEM_ID_INTER, "Inter", origem)
    if settings.ITEM_ID_NUBANK:
        await sincronizar_item(db, settings.ITEM_ID_NUBANK, "Nubank", origem)
