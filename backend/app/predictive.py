from fastapi import APIRouter, Depends, Query, status
from typing import Dict, Any

from app.auth.dependencies import require_role
from app.services.prediction_service import calculate_hotspots, get_predictive_trends
from app.services.simulation_service import run_whatif_simulation

router = APIRouter(prefix="/api/predictive", tags=["Predictive Insights"])

@router.get("/hotspots", response_model=Dict[str, Any])
async def get_hotspots(
    current_user: Dict[str, Any] = Depends(require_role("authority"))
):
    """
    Returns calculated geographic clusters where civic issues are concentrated.
    """
    return calculate_hotspots()

@router.get("/trends", response_model=Dict[str, Any])
async def get_trends(
    current_user: Dict[str, Any] = Depends(require_role("authority"))
):
    """
    Returns rising categories, seasonal risk patterns, and future workload expectations.
    """
    return get_predictive_trends()

@router.get("/simulate", response_model=Dict[str, Any])
async def simulate_whatif(
    addedTeams: int = Query(0, ge=0, description="Number of additional repair teams"),
    budgetIncrease: float = Query(0.0, ge=0.0, description="Percentage budget increase"),
    priorityStrategy: str = Query("default", description="Priority queueing strategy (default, severity_first, proximity_first)"),
    participationBoost: float = Query(0.0, ge=0.0, description="Percentage citizen participation increase"),
    verificationBoost: float = Query(0.0, ge=0.0, description="Percentage validation/verification automation boost"),
    current_user: Dict[str, Any] = Depends(require_role("authority"))
):
    """
    Simulates projected improvements to city repair SLAs and backlog reductions.
    """
    return run_whatif_simulation(
        added_teams=addedTeams,
        budget_increase=budgetIncrease,
        priority_strategy=priorityStrategy,
        participation_boost=participationBoost,
        verification_boost=verificationBoost
    )
