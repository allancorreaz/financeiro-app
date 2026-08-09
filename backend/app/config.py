"""
Configura??es do backend, carregadas de vari?veis de ambiente (.env).
Nunca colocar segredos direto no c?digo - sempre via vari?vel de ambiente.
"""
import os
import warnings
import secrets
from dotenv import load_dotenv

load_dotenv()


class Settings:
    # Credenciais da Pluggy (pegar no Dashboard: dashboard.pluggy.ai)
    PLUGGY_CLIENT_ID: str = os.getenv("PLUGGY_CLIENT_ID", "")
    PLUGGY_CLIENT_SECRET: str = os.getenv("PLUGGY_CLIENT_SECRET", "")
    PLUGGY_BASE_URL: str = "https://api.pluggy.ai"

    # IDs das conex?es j? feitas no Meu Pluggy (um itemId por banco conectado)
    # Preencher depois de conectar Inter e Nubank em meu.pluggy.ai
    ITEM_ID_INTER: str = os.getenv("ITEM_ID_INTER", "")
    ITEM_ID_NUBANK: str = os.getenv("ITEM_ID_NUBANK", "")

    # Segredo usado para validar a assinatura dos webhooks da Pluggy
    PLUGGY_WEBHOOK_SECRET: str = os.getenv("PLUGGY_WEBHOOK_SECRET", "")

    # Chave usada para autenticar chamadas dos SEUS clientes (app/navegador) na SUA API
    # Gere uma string aleat?ria longa e guarde no .env - n?o ? a mesma coisa que o token da Pluggy
    API_ACCESS_TOKEN: str = os.getenv("API_ACCESS_TOKEN", "")

    # Caminho do banco SQLite
    DATABASE_PATH: str = os.getenv("DATABASE_PATH", "./data/financeiro.db")

    # Ambiente
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development").strip().lower()
    DEMO_MODE: bool = os.getenv("DEMO_MODE", "false").strip().lower() in {"1", "true", "yes", "on"}

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"

    def validate_startup(self) -> None:
        missing = []
        if not self.PLUGGY_CLIENT_ID:
            missing.append("PLUGGY_CLIENT_ID")
        if not self.PLUGGY_CLIENT_SECRET:
            missing.append("PLUGGY_CLIENT_SECRET")
        if not self.API_ACCESS_TOKEN:
            missing.append("API_ACCESS_TOKEN")

        if missing and self.is_production:
            raise RuntimeError(
                "Vari?veis obrigat?rias ausentes no .env: " + ", ".join(missing)
            )

        if missing:
            warnings.warn(
                "Modo desenvolvimento sem configura??o completa. Recursos que dependem "
                "da Pluggy/token ficar?o indispon?veis at? preencher: "
                + ", ".join(missing),
                stacklevel=2,
            )

        if self.API_ACCESS_TOKEN and len(self.API_ACCESS_TOKEN) < 32:
            raise RuntimeError("API_ACCESS_TOKEN deve ter pelo menos 32 caracteres.")

        if self.is_production and not self.PLUGGY_WEBHOOK_SECRET:
            raise RuntimeError(
                "PLUGGY_WEBHOOK_SECRET ? obrigat?rio em produ??o para validar webhooks."
            )

    @staticmethod
    def generate_secret_hint() -> str:
        return secrets.token_hex(32)


settings = Settings()
