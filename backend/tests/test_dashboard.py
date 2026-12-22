def test_an_empty_dashboard(api):
    dashboard = api.get("dashboard")
    assert list(dashboard) == [
        "open_pipeline",
        "expected_revenue",
        "months",
        "funnel",
        "follow_ups",
        "recent",
    ]
    assert dashboard["open_pipeline"] == dashboard["expected_revenue"] == 0
    assert (len(dashboard["months"]), len(dashboard["funnel"])) == (12, 5)
    assert dashboard["follow_ups"] == dashboard["recent"] == []


def test_the_dashboard_follows_the_records(api):
    contact = api.contact()["id"]
    deal = api.deal(stage="Proposal", value=5, contact_id=contact)["id"]
    api.activity(contact_id=contact, follow_up_date="2026-12-14", next_step="Send the quote")
    dashboard = api.get("dashboard")
    assert (dashboard["open_pipeline"], dashboard["expected_revenue"]) == (5, 3)
    [follow_up] = dashboard["follow_ups"]
    assert (follow_up["text"], follow_up["due"], follow_up["about"]["name"]) == (
        "Send the quote",
        "2026-12-14",
        "Joel Friedman",
    )

    api.patch(f"deals/{deal}", {"stage": "Won"})
    dashboard = api.get("dashboard")
    assert (dashboard["open_pipeline"], dashboard["months"][-1]["revenue"]) == (0, 5)
    assert dashboard["funnel"][-1] == {
        "stage": "Won",
        "value": 5,
        "deals": 1,
        "open": 0,
        "lost": 0,
    }
    assert dashboard["recent"][0]["to_stage"] == "Won"


def test_recent_activity_is_the_latest_seven(api):
    contact = api.contact()["id"]
    for day in range(1, 10):
        api.activity(f"Day {day}", contact_id=contact, happened_at=f"2026-12-0{day}T09:00")
    recent = [entry["description"] for entry in api.get("dashboard")["recent"]]
    assert recent == [f"Day {day}" for day in range(9, 2, -1)]
