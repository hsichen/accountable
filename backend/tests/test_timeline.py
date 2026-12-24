def told(entries):
    """A timeline as short text, to compare its order."""
    return [
        entry["description"]
        if entry["kind"] == "activity"
        else f"{entry['from_stage']} to {entry['to_stage']}"
        for entry in entries
    ]


def test_newest_first_with_stage_changes_mixed_in(api, clock):
    deal = api.deal()["id"]
    api.activity("Early", deal_id=deal, happened_at="2026-12-17T09:00")
    api.patch(f"deals/{deal}", {"stage": "Qualified"})
    clock("2026-12-18T14:30")
    api.activity("Late", deal_id=deal, happened_at="2026-12-18T14:30")
    api.activity("Between, added last", deal_id=deal, happened_at="2026-12-18T09:59")
    timeline = api.get(f"deals/{deal}")["timeline"]
    assert told(timeline) == [
        "Late",
        "New to Qualified",
        "Between, added last",
        "Early",
    ]


def test_when_times_are_equal_the_one_added_last_comes_first(api):
    deal = api.deal()["id"]
    now = "2026-12-18T10:00"
    api.activity("First", deal_id=deal, happened_at=now)
    api.patch(f"deals/{deal}", {"stage": "Qualified"})
    api.activity("Third", deal_id=deal, happened_at=now)
    api.patch(f"deals/{deal}", {"stage": "Proposal"})
    api.activity("Fifth", deal_id=deal, happened_at=now)
    timeline = api.get(f"deals/{deal}")["timeline"]
    assert told(timeline) == [
        "Fifth",
        "Qualified to Proposal",
        "Third",
        "New to Qualified",
        "First",
    ]


def test_what_each_entry_returns(api):
    organization = api.organization()["id"]
    deal = api.deal(organization_id=organization)["id"]
    about = {
        "kind": "deal",
        "id": deal,
        "name": "Lighting controls",
        "organization_name": "Vantry Logistics",
    }
    activity = api.activity(deal_id=deal, follow_up_date="2026-12-21", next_step="Send the quote")
    assert activity == {
        "kind": "activity",
        "id": activity["id"],
        "type": "Call",
        "description": "Left a message",
        "at": "2026-12-17T09:00",
        "follow_up_date": "2026-12-21",
        "next_step": "Send the quote",
        "done": False,
        "created_by_name": "Local user",
        "about": about,
    }
    api.patch(f"deals/{deal}", {"stage": "Qualified"})
    change, logged = api.get(f"deals/{deal}")["timeline"]
    assert logged == activity
    assert change == {
        "kind": "stage",
        "id": change["id"],
        "from_stage": "New",
        "to_stage": "Qualified",
        "at": "2026-12-18T10:00",
        "can_undo": True,
        "about": about,
    }


def test_a_contacts_timeline_includes_their_deals(api):
    contact, other = api.contact()["id"], api.contact("Dana Whitlock")["id"]
    deal = api.deal(contact_id=contact)["id"]
    api.activity("About Joel", contact_id=contact)
    api.activity("About the deal", deal_id=deal)
    api.activity("About Dana", contact_id=other)
    api.patch(f"deals/{deal}", {"stage": "Won"})

    timeline = api.get(f"contacts/{contact}")["timeline"]
    assert told(timeline) == ["New to Won", "About the deal", "About Joel"]
    assert [entry["about"]["kind"] for entry in timeline] == ["deal", "deal", "contact"]
    assert api.get("contacts")[0]["activity_count"] == 1

    api.patch(f"deals/{deal}", {"contact_id": other})
    assert told(api.get(f"contacts/{contact}")["timeline"]) == ["About Joel"]
    assert told(api.get(f"contacts/{other}")["timeline"]) == [
        "New to Won",
        "About Dana",
        "About the deal",
    ]


def test_an_activity_can_be_changed_ticked_and_deleted(api):
    deal = api.deal()["id"]
    activity = api.activity(deal_id=deal, follow_up_date="2026-12-21", next_step="Send the quote")[
        "id"
    ]
    changed = api.patch(f"activities/{activity}", {"description": "Spoke to Joel", "type": "Note"})
    assert (changed["description"], changed["type"], changed["next_step"]) == (
        "Spoke to Joel",
        "Note",
        "Send the quote",
    )
    assert api.patch(f"activities/{activity}", {"done": True})["done"] is True
    assert api.patch(f"activities/{activity}", {"done": False})["done"] is False
    api.delete(f"activities/{activity}")
    assert api.get(f"deals/{deal}")["timeline"] == []


def test_removing_the_follow_up_date_clears_the_next_step_and_done(api):
    deal = api.deal()["id"]
    activity = api.activity(
        deal_id=deal, follow_up_date="2026-12-21", next_step="Send the quote", done=True
    )["id"]
    cleared = api.patch(f"activities/{activity}", {"follow_up_date": None})
    assert (cleared["follow_up_date"], cleared["next_step"], cleared["done"]) == (
        None,
        None,
        False,
    )


def test_a_next_step_or_done_mark_without_a_follow_up_date_is_dropped(api):
    deal = api.deal()["id"]
    activity = api.activity(deal_id=deal, next_step="Send the quote", done=True)
    assert (activity["next_step"], activity["done"]) == (None, False)


def undoable(entries):
    return [(entry["to_stage"], entry["can_undo"]) for entry in entries if entry["kind"] == "stage"]


def test_only_the_newest_stage_change_of_a_deal_says_it_can_be_undone(api):
    contact = api.contact()["id"]
    deal = api.deal(contact_id=contact)["id"]
    api.patch(f"deals/{deal}", {"stage": "Qualified"})
    api.patch(f"deals/{deal}", {"stage": "Proposal"})
    api.activity(deal_id=deal)
    assert undoable(api.get(f"deals/{deal}")["timeline"]) == [
        ("Proposal", True),
        ("Qualified", False),
    ]
    # Shown only on the deal's own page.
    assert undoable(api.get(f"contacts/{contact}")["timeline"]) == [
        ("Proposal", False),
        ("Qualified", False),
    ]
    assert undoable(api.get("dashboard")["recent"]) == [("Proposal", False), ("Qualified", False)]

    api.patch(f"deals/{deal}", {"value": 2000})
    assert undoable(api.get(f"deals/{deal}")["timeline"]) == [
        ("Proposal", False),
        ("Qualified", False),
    ]
