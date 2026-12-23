"""What each request may contain, and the message for each thing that's wrong with it.

frontend/src/lib/validate.ts makes the same checks with the same words before saving.
"""

import re
from datetime import date, datetime
from typing import Annotated, Any
from urllib.parse import urlsplit

from pydantic import BaseModel, BeforeValidator, Field, field_validator
from pydantic_core import PydanticCustomError

from backend import rules, settings

LINE_LIMIT = 200
TEXT_LIMIT = 5_000
VALUE_LIMIT = 1_000_000_000
LARGEST_ID = 2**63 - 1

_EMAIL = re.compile(r"[^\s@]+@[^\s@]+\.[^\s@]+")
_HOST = re.compile(r"([\w-]+\.)+[^\W\d_]{2,}")


def _refuse(message: str) -> PydanticCustomError:
    # The template must be a fixed string, so the message goes in through its context.
    return PydanticCustomError("refused", "{message}", {"message": message})


def _text(limit: int, required: str | None = None):
    def check(value: Any) -> str | None:
        if value is not None and not isinstance(value, str):
            raise _refuse("Enter text")
        text = (value or "").strip()
        if len(text) > limit:
            raise _refuse(f"Use {limit:,} characters or fewer")
        if not text and required:
            raise _refuse(required)
        return text or None

    return BeforeValidator(check)


def _one_of(values: tuple[str, ...], message: str):
    def check(value: Any) -> str:
        if value not in values:
            raise _refuse(message)
        return value

    return BeforeValidator(check)


def _website(value: str | None) -> str | None:
    if value is None:
        return None
    address = value if "://" in value else f"https://{value}"
    try:
        parts = urlsplit(address)
        _ = parts.port  # Read only to check it: raises when the port isn't a number.
        good = (
            parts.scheme in ("http", "https")
            and "@" not in parts.netloc
            and _HOST.fullmatch(parts.hostname or "")
            and not re.search(r"\s", address)
        )
    except ValueError:
        good = False
    if not good:
        raise _refuse("Enter a web address, such as example.com")
    return address


def _email(value: str | None) -> str | None:
    if value is not None and not _EMAIL.fullmatch(value):
        raise _refuse("Enter an email address, such as name@example.com")
    return value


def _value(value: Any) -> int:
    if value is None or value == "" or (isinstance(value, str) and not value.strip()):
        raise _refuse("Enter a value")
    if isinstance(value, bool) or not isinstance(value, int | float):
        raise _refuse("Enter a value in dollars, such as 12,500")
    if value < 0:
        raise _refuse("The value can't be negative")
    if value > VALUE_LIMIT:
        raise _refuse(f"The value can't be more than ${VALUE_LIMIT:,}")
    if isinstance(value, float):
        raise _refuse("Enter whole dollars, with no cents")
    return value


def _probability(value: Any) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= 100:
        raise _refuse("Enter a probability from 0 to 100")
    return value


def _day(required: str | None = None, unreadable: str = "Choose a date"):
    def check(value: Any) -> date | None:
        if value is None or value == "":
            if required:
                raise _refuse(required)
            return None
        try:
            day = date.fromisoformat(value)
        except (TypeError, ValueError):
            raise _refuse(required or unreadable) from None
        if not 1900 <= day.year < 3000:
            raise _refuse("Enter the year in full, such as 2026")
        return day

    return BeforeValidator(check)


def _happened_at(value: Any) -> datetime:
    """Sent as the viewer's local minute, and kept in UTC."""
    try:
        moment = datetime.fromisoformat(value).replace(second=0, microsecond=0)
    except (TypeError, ValueError):
        raise _refuse("Choose when it happened") from None
    if moment.tzinfo:
        raise _refuse("Choose when it happened")
    if moment.year < 1900:
        raise _refuse("Enter the year in full, such as 2026")
    moment = settings.from_viewer(moment)
    if moment > settings.now():
        raise _refuse("This can't be in the future")
    return moment


def _id(value: Any) -> int | None:
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, int) or not 0 < value <= LARGEST_ID:
        raise _refuse("Choose one from the list")
    return value


Name = Annotated[str, _text(LINE_LIMIT, "Enter a name")]
Line = Annotated[str | None, _text(LINE_LIMIT)]
LongText = Annotated[str | None, _text(TEXT_LIMIT)]
# Validators run from right to left, so the text is trimmed first.
Website = Annotated[str | None, BeforeValidator(_website), _text(LINE_LIMIT)]
Email = Annotated[str | None, BeforeValidator(_email), _text(LINE_LIMIT)]
Status = Annotated[str, _one_of(rules.STATUSES, "Choose a status")]
Stage = Annotated[str, _one_of(rules.STAGES, "Choose a stage")]
ActivityType = Annotated[str, _one_of(rules.ACTIVITY_TYPES, "Choose a type")]
Value = Annotated[int, BeforeValidator(_value)]
Probability = Annotated[int, BeforeValidator(_probability)]
CloseDate = Annotated[date, _day("Choose a close date")]
Day = Annotated[date | None, _day()]
# Whether a new deal needs a close date depends on its stage.
NewCloseDate = Annotated[date | None, _day(unreadable="Choose a close date")]
Description = Annotated[str, _text(TEXT_LIMIT, "Enter a description")]
HappenedAt = Annotated[datetime, BeforeValidator(_happened_at)]
Id = Annotated[int | None, BeforeValidator(_id)]

# A field left out is checked as if it were blank, so it gets the same message.
REQUIRED: Any = Field(default=None, validate_default=True)
NOT_SENT: Any = None


class Changes(BaseModel):
    """Every field is optional, and only the ones that were sent count."""

    def sent(self) -> dict[str, Any]:
        return self.model_dump(exclude_unset=True)


class OrganizationChanges(Changes):
    name: Name = NOT_SENT
    website: Website = None
    industry: Line = None
    notes: LongText = None


class NewOrganization(OrganizationChanges):
    name: Name = REQUIRED


class ContactChanges(Changes):
    name: Name = NOT_SENT
    email: Email = None
    phone: Line = None
    job_title: Line = None
    status: Status = NOT_SENT
    organization_id: Id = None
    new_organization_name: Line = None


class NewContact(ContactChanges):
    name: Name = REQUIRED
    status: Status = "Lead"


class _DealFields(Changes):
    """What a new deal and a change to a deal share; they differ on the close date."""

    name: Name = NOT_SENT
    organization_id: Id = None
    new_organization_name: Line = None
    contact_id: Id = None
    new_contact_name: Line = None
    stage: Stage = NOT_SENT
    value: Value = NOT_SENT
    probability: Probability = NOT_SENT


class DealChanges(_DealFields):
    close_date: CloseDate = NOT_SENT


class NewDeal(_DealFields):
    name: Name = REQUIRED
    stage: Stage = "New"
    value: Value = REQUIRED
    close_date: NewCloseDate = REQUIRED

    @field_validator("close_date")
    @classmethod
    def _open_deals_need_a_close_date(cls, day: date | None, info) -> date | None:
        # Checked here as well as in the rules, so it's reported along with the other fields.
        if day is None and rules.is_open(info.data.get("stage", "")):
            raise _refuse("Choose a close date")
        return day


class Move(BaseModel):
    stage: Stage = REQUIRED
    before_id: Id = None
    close_date: Day = None


class ActivityChanges(Changes):
    type: ActivityType = NOT_SENT
    description: Description = NOT_SENT
    happened_at: HappenedAt = NOT_SENT
    follow_up_date: Day = None
    next_step: Line = None
    done: bool = False


class NewActivity(ActivityChanges):
    type: ActivityType = REQUIRED
    contact_id: Id = None
    deal_id: Id = None
    description: Description = REQUIRED
    happened_at: HappenedAt = REQUIRED
