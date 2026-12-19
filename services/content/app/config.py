from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    service_name: str = "unknown"
    service_port: int = 8000
    db_url: str = ""
    jwt_secret: str = ""
    jwt_expire_minutes: int = 120
    auth_internal_url: str = "http://auth-service:8000"
    public_site_origin: str = ""
    frontend_internal_url: str = "http://frontend:3000"
    cache_revalidation_secret: str = ""

    @field_validator("cache_revalidation_secret")
    @classmethod
    def validate_cache_revalidation_secret(cls, value: str) -> str:
        value = value.strip()
        if value and len(value) < 32:
            raise ValueError("CACHE_REVALIDATION_SECRET must contain at least 32 characters")
        return value


settings = Settings()
