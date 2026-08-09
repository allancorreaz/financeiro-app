from fastapi import FastAPI
from contextlib import asynccontextmanager

from app.config import settings
from app.database import init_db
from app.routes import contas, webhook


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.validate_startup()
    init_db()
    yield


app = FastAPI(title="Financeiro App", lifespan=lifespan)

app.include_router(contas.router, tags=["contas"])
app.include_router(webhook.router, tags=["webhook"])


@app.get("/health")
def health():
    """Endpoint simples pra keep-alive e checagem de que o backend está de pé."""
    return {"status": "ok", "environment": settings.ENVIRONMENT}
