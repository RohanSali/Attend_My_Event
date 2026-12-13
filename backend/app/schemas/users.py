from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

SUBSCRIPTION_TIER = Literal["free", "paid"]


class SubscriptionInfo(BaseModel):
    tier: SUBSCRIPTION_TIER = "free"
    status: str = "active"
    radius_meters: int = 200
    can_change_area: bool = False
    original_price_inr: int = 100
    current_price_inr: int = 0
    offer_label: str = "Launch Offer — Free for Limited Time"
    started_at: Optional[str] = None
    updated_at: Optional[str] = None


class SubscriptionUpdateRequest(BaseModel):
    tier: SUBSCRIPTION_TIER


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    display_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    city: Optional[str] = Field(default=None, max_length=120)
    age: Optional[int] = Field(default=None, ge=1, le=120)
    bio: Optional[str] = Field(default=None, max_length=1000)
    photo_url: Optional[str] = Field(default=None, max_length=2000)

    @field_validator("photo_url")
    @classmethod
    def validate_photo_url(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            return ""
        lower = cleaned.lower()
        if not (lower.startswith("https://") or lower.startswith("http://")):
            raise ValueError("photo_url must start with https:// or http://.")
        return cleaned


class ProfileResponse(BaseModel):
    uid: str
    email: Optional[str] = None
    display_name: Optional[str] = None
    city: Optional[str] = None
    age: Optional[int] = None
    bio: Optional[str] = None
    photo_url: Optional[str] = None
    is_admin: bool = False
    subscription: SubscriptionInfo = Field(default_factory=SubscriptionInfo)
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
