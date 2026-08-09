"""
Tabelas do banco de dados local.
"""
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime

from app.database import Base


class Conta(Base):
    """Uma conta corrente ou cartão de crédito conectado via Pluggy."""
    __tablename__ = "contas"

    id = Column(Integer, primary_key=True, index=True)
    pluggy_account_id = Column(String, unique=True, index=True)  # id da conta na Pluggy
    pluggy_item_id = Column(String, index=True)  # id da conexão (banco) na Pluggy
    banco = Column(String)  # ex: "Inter", "Nubank"
    tipo = Column(String)  # ex: "BANK" (conta corrente) ou "CREDIT" (cartão)
    nome = Column(String)  # ex: "Cartão adicional", "Conta Corrente"
    saldo = Column(Float, default=0.0)
    limite_credito = Column(Float, nullable=True)
    atualizado_em = Column(DateTime, default=datetime.utcnow)

    transacoes = relationship("Transacao", back_populates="conta")


class Transacao(Base):
    """Uma movimentação (débito, crédito, compra no cartão)."""
    __tablename__ = "transacoes"

    id = Column(Integer, primary_key=True, index=True)
    pluggy_transaction_id = Column(String, unique=True, index=True)
    conta_id = Column(Integer, ForeignKey("contas.id"))
    descricao = Column(String)
    valor = Column(Float)
    data = Column(DateTime)
    categoria = Column(String, nullable=True)
    parcela_atual = Column(Integer, nullable=True)
    parcela_total = Column(Integer, nullable=True)
    criado_em = Column(DateTime, default=datetime.utcnow)

    conta = relationship("Conta", back_populates="transacoes")


class SyncLog(Base):
    """Histórico de sincronizações, útil pra depurar problemas."""
    __tablename__ = "sync_logs"

    id = Column(Integer, primary_key=True, index=True)
    origem = Column(String)  # "manual", "webhook", "cron"
    sucesso = Column(Boolean, default=True)
    mensagem = Column(String, nullable=True)
    executado_em = Column(DateTime, default=datetime.utcnow)
