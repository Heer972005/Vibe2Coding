from typing import Dict, Any, List
from app.services.prediction_service import get_all_prediction_issues, calculate_hotspots
from app.services.assignment_service import get_repair_teams

def run_whatif_simulation(
    added_teams: int = 0,
    budget_increase: float = 0.0,
    priority_strategy: str = "default",
    participation_boost: float = 0.0,
    verification_boost: float = 0.0
) -> Dict[str, Any]:
    """
    Simulation Engine:
    Projects municipal service metrics 30 days into the future under what-if parameters.
    """
    issues = get_all_prediction_issues()
    teams = get_repair_teams()
    
    # Baseline stats
    active_issues = [i for i in issues if i.get("status") in ["reported", "assigned", "in_progress"]]
    active_count = len(active_issues)
    
    num_teams_baseline = max(1, len(teams))
    num_teams_simulated = num_teams_baseline + added_teams
    
    # Baseline capacity
    # Assume 1 team can resolve 0.5 issues per day on average (baseline)
    base_team_rate = 0.5
    baseline_capacity_per_day = num_teams_baseline * base_team_rate
    
    # Projected growth rate (incoming reports per day)
    # Assume 1.5 issues reported per day baseline
    base_growth_rate = 1.5
    simulated_growth_rate = base_growth_rate
    
    # 1. Budget Increase effect
    # Every 10% budget increase increases crew resolution capacity by 5% (better equipment, overtime pay)
    budget_efficiency = 1.0 + (budget_increase / 100.0) * 0.5
    
    # 2. Priority Strategy effect
    # severity_first: prioritization reduces delay on critical items but might increase minor backlog.
    # proximity_first: scheduling reduces travel times, boosting overall resolution rate by 15%.
    priority_efficiency = 1.0
    if priority_strategy == "proximity_first":
        priority_efficiency = 1.15
        
    # 3. Citizen Participation Boost effect
    # More citizen reporting increases incoming reports initially (+15% reports per 50% boost)
    # But crowdsourced reports improve categorization accuracy, increasing team efficiency by 5% per 50% boost
    reporting_factor = 1.0 + (participation_boost / 100.0) * 0.3
    simulated_growth_rate = base_growth_rate * reporting_factor
    participation_efficiency = 1.0 + (participation_boost / 100.0) * 0.1
    
    # 4. Community Verification Boost effect
    # Faster verification reduces the administrative lag in closing tasks, increasing capacity by 8% per 50% boost
    verification_efficiency = 1.0 + (verification_boost / 100.0) * 0.16
    
    # Combined simulated capacity per day
    simulated_team_rate = base_team_rate * budget_efficiency * priority_efficiency * participation_efficiency * verification_efficiency
    simulated_capacity_per_day = num_teams_simulated * simulated_team_rate
    
    # 30-Day projections
    baseline_resolved_30d = baseline_capacity_per_day * 30
    baseline_reported_30d = base_growth_rate * 30
    baseline_backlog_30d = max(0.0, active_count + baseline_reported_30d - baseline_resolved_30d)
    
    simulated_resolved_30d = simulated_capacity_per_day * 30
    simulated_reported_30d = simulated_growth_rate * 30
    simulated_backlog_30d = max(0.0, active_count + simulated_reported_30d - simulated_resolved_30d)
    
    # 1. Backlog reduction rate
    backlog_reduction_pct = 0.0
    if active_count > 0:
        backlog_diff = baseline_backlog_30d - simulated_backlog_30d
        backlog_reduction_pct = round(max(0.0, (backlog_diff / active_count) * 100.0), 1)
    else:
        backlog_reduction_pct = 100.0
        
    # 2. Predicted resolution time (average in hours)
    # Baseline average resolution time: e.g. 72 hours
    base_res_time = 72.0
    capacity_ratio = simulated_capacity_per_day / baseline_capacity_per_day
    
    # Priority strategy speeds up resolution of issues
    strategy_speedup = 1.0
    if priority_strategy == "severity_first":
        # Critical issues are solved 30% faster
        strategy_speedup = 1.3
        
    simulated_res_time = base_res_time / (capacity_ratio * strategy_speedup)
    # Cap simulated resolution time at minimum 12 hours
    simulated_res_time = round(max(12.0, simulated_res_time), 1)
    
    # 3. Workload changes
    base_workload = round(active_count / num_teams_baseline, 1)
    sim_workload = round(simulated_backlog_30d / num_teams_simulated, 1)
    workload_change_pct = round(((sim_workload - base_workload) / base_workload) * 100.0, 1) if base_workload > 0 else 0.0
    
    # 4. Hotspot changes
    hotspots_data = calculate_hotspots()
    base_hotspots_count = len(hotspots_data.get("hotspots", []))
    # Hotspot reduction is correlated with backlog reduction
    sim_hotspots_count = max(0, int(base_hotspots_count * (1.0 - (backlog_reduction_pct / 100.0) * 0.8)))
    
    # 5. Service level (SLA) improvement
    # Baseline SLA compliance is 68%
    base_sla = 68.0
    # Factors improving SLA compliance:
    # - priorityStrategy: severity_first gives +15% SLA compliance
    # - capacity ratio: more capacity relative to incoming growth improves SLA compliance
    sla_boost = 0.0
    if priority_strategy == "severity_first":
        sla_boost += 15.0
    elif priority_strategy == "proximity_first":
        sla_boost += 8.0
        
    capacity_growth_ratio = simulated_capacity_per_day / max(0.1, simulated_growth_rate)
    base_capacity_growth_ratio = baseline_capacity_per_day / base_growth_rate
    ratio_improvement = (capacity_growth_ratio - base_capacity_growth_ratio) * 12.0
    
    simulated_sla = base_sla + sla_boost + ratio_improvement
    simulated_sla = round(min(98.0, max(base_sla, simulated_sla)), 1)
    sla_improvement = round(simulated_sla - base_sla, 1)
    
    return {
        "baseline": {
            "resolutionTimeHours": base_res_time,
            "backlogIssues": int(baseline_backlog_30d),
            "teamWorkload": base_workload,
            "hotspotsCount": base_hotspots_count,
            "slaCompliance": base_sla
        },
        "simulated": {
            "resolutionTimeHours": simulated_res_time,
            "backlogIssues": int(simulated_backlog_30d),
            "teamWorkload": sim_workload,
            "hotspotsCount": sim_hotspots_count,
            "slaCompliance": simulated_sla
        },
        "impact": {
            "resolutionTimeReductionHours": round(max(0.0, base_res_time - simulated_res_time), 1),
            "backlogReductionPercent": backlog_reduction_pct,
            "workloadChangePercent": workload_change_pct,
            "hotspotsResolved": max(0, base_hotspots_count - sim_hotspots_count),
            "slaImprovementPercent": sla_improvement
        }
    }
