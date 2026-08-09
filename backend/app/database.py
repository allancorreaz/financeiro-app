"""
Conexão com o banco SQLite local (dentro da VM).
"""
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

from app.config import settings

os.makedirs(os.path.dirname(settings.DATABASE_PATH) or ".", exist_ok=True)

engine = create_engine(
    f"sqlite:///{settings.DATABASE_PATH}",
    connect_args={"check_same_thread": False},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    # Importa os models aqui para garantir que as tabelas sejam registradas antes do create_all
    from app import models  # noqa: F401
    Base.metadata.create_all(bind=engine)
