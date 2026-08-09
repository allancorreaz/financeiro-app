"""
Cliente para falar com a API da Pluggy.
Documentação oficial: https://docs.pluggy.ai
"""
import httpx
from app.config import settings

_cached_api_key: str | None = None
_DEFAULT_TIMEOUT = httpx.Timeout(30.0, connect=10.0)


def _build_client() -> httpx.AsyncClient:
    return httpx.AsyncClient(timeout=_DEFAULT_TIMEOUT)


async def get_api_key() -> str:
    """
    Autentica com Client ID/Secret e retorna um API Key temporário da Pluggy.
    Este token é diferente do itemId - ele autentica SUA aplicação, não uma conta bancária.
    """
    global _cached_api_key
    if _cached_api_key:
        return _cached_api_key

    async with _build_client() as client:
        resp = await client.post(
            f"{settings.PLUGGY_BASE_URL}/auth",
            json={
                "clientId": settings.PLUGGY_CLIENT_ID,
                "clientSecret": settings.PLUGGY_CLIENT_SECRET,
            },
        )
        resp.raise_for_status()
        data = resp.json()
        _cached_api_key = data["apiKey"]
        return _cached_api_key


async def listar_contas(item_id: str) -> list[dict]:
    """Busca as contas (corrente e/ou cartão) associadas a uma conexão (itemId)."""
    api_key = await get_api_key()
    async with _build_client() as client:
        resp = await client.get(
            f"{settings.PLUGGY_BASE_URL}/accounts",
            params={"itemId": item_id},
            headers={"X-API-KEY": api_key},
        )
        resp.raise_for_status()
        return resp.json()["results"]


async def listar_transacoes(account_id: str, desde: str | None = None) -> list[dict]:
    """
    Busca transações de uma conta específica.
    `desde` no formato YYYY-MM-DD, opcional - se omitido, traz o histórico padrão da Pluggy.
    """
    api_key = await get_api_key()
    params = {"accountId": account_id, "pageSize": 500}
    if desde:
        params["from"] = desde

    async with _build_client() as client:
        resp = await client.get(
            f"{settings.PLUGGY_BASE_URL}/transactions",
            params=params,
            headers={"X-API-KEY": api_key},
        )
        resp.raise_for_status()
        return resp.json()["results"]


async def atualizar_item(item_id: str) -> dict:
    """Pede pra Pluggy buscar dados novos do banco agora (força uma atualização)."""
    api_key = await get_api_key()
    async with _build_client() as client:
        resp = await client.patch(
            f"{settings.PLUGGY_BASE_URL}/items/{item_id}",
            headers={"X-API-KEY": api_key},
        )
        resp.raise_for_status()
        return resp.json()
