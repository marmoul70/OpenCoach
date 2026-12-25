"""Recherche globale : GET /api/search?q=…"""

from __future__ import annotations

from datetime import date, datetime
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.session import get_db
from opencoach.services.global_search import global_search

router = APIRouter(prefix="/api/search", tags=["search"])


class SearchHitResponse(BaseModel):
    title: str
    subtitle: str | None
    date: date | None
    path: str
    score: int


class SearchCategoryResponse(BaseModel):
    key: str
    label: str
    total: int
    items: list[SearchHitResponse]


class SearchResponse(BaseModel):
    query: str
    categories: list[SearchCategoryResponse]


@router.get("", response_model=SearchResponse)
def search(
    q: str = Query("", max_length=120),
    limit: int = Query(6, ge=1, le=50),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SearchResponse:
    today = datetime.now(ZoneInfo("Europe/Paris")).date()
    categories = global_search(db, athlete_profile_id, q, today=today, limit=limit)
    return SearchResponse(
        query=q,
        categories=[
            SearchCategoryResponse(
                key=category.key, label=category.label, total=category.total,
                items=[SearchHitResponse(title=hit.title, subtitle=hit.subtitle, date=hit.day, path=hit.path, score=hit.score) for hit in category.items],
            )
            for category in categories
        ],
    )
