"""The sample data for a given day. The same day always gives the same data.

Accountable's made-up user sells commercial lighting. Every company, person, phone number and
email address here is made up. Dates are counted back or forward from the day it's loaded, and
everything that has already happened is dated yesterday or earlier, so it's never in the future.
The one exception is the first of a month, when this month's wins close that day.
"""

from datetime import date, datetime, time, timedelta

from backend.rules import CLOSED_STAGES, OPEN_STAGES, USUAL_PROBABILITY

# name, web name, industry, notes
ORGANIZATIONS = [
    (
        "Harbor & Pine Hotels",
        "harborandpine",
        "Hospitality",
        "Four hotels along the coast. Work has to fit around guests.",
    ),
    (
        "Bright Fern Grocers",
        "brightfern",
        "Retail",
        "Deliveries before 7 AM, so mornings are busy.",
    ),
    (
        "Redwood County Libraries",
        "redwoodlibraries",
        "Public sector",
        "Orders over $25,000 need three quotes.",
    ),
    ("Solace Spa", "solacespa", "Wellness", None),
    (
        "Copperline Brewing",
        "copperline",
        "Food and drink",
        "Fixtures in the brewhouse must be sealed against steam.",
    ),
    ("Greywater Marine", "greywater", "Marine", None),
    ("Summit Row Gyms", "summitrow", "Fitness", "Seven gyms, and planning two more."),
    ("Quillstone Books", "quillstone", "Retail", None),
    ("Juniper Court Homes", "junipercourt", "Real estate", "Manages 340 apartments."),
    (
        "Ashgrove Schools",
        "ashgrove",
        "Education",
        "Work can only be done in the school holidays.",
    ),
    (
        "Marlowe Freight",
        "marlowe",
        "Logistics",
        "Runs day and night. Ask for the shift manager on arrival.",
    ),
    ("Tidewell Dental", "tidewell", "Healthcare", None),
    ("Kestrel Outdoor", "kestrel", "Retail", "Six stores with the same layout."),
    ("Larkspur Living", "larkspur", "Real estate", None),
    (
        "Oakhurst Medical",
        "oakhurst",
        "Healthcare",
        "The safety team signs off all electrical work.",
    ),
    (
        "Halden Architects",
        "halden",
        "Architecture",
        "Often brings us in on their clients' projects.",
    ),
    (
        "Ironbridge Steel",
        "ironbridge",
        "Manufacturing",
        "Hard hats and safety boots on site.",
    ),
    (
        "Vantry Logistics",
        "vantry",
        "Logistics",
        "Our largest customer for warehouse work.",
    ),
    ("Fable & Rye", "fableandrye", "Food and drink", None),
    (
        "Canvas Street Gallery",
        "canvasstreet",
        "Arts",
        "Light levels matter for the paintings.",
    ),
    ("Pallet & Post", None, "Logistics", None),
]

# name, job title, organization, status. The first 21 are the main contact at each organization.
CONTACTS = [
    ("Dana Whitlock", "Head of facilities", 0, "Customer"),
    ("Marcus Oyelaran", "Store operations manager", 1, "Customer"),
    ("Ines Carvalho", "Buildings manager", 2, "Customer"),
    ("Priya Raman", "Owner", 3, "Customer"),
    ("Theo Lindqvist", "Head brewer", 4, "Customer"),
    ("Ruth Abara", "Yard manager", 5, "Customer"),
    ("Caleb Ortiz", "Operations director", 6, "Customer"),
    ("Hannah Voss", "Owner", 7, "Customer"),
    ("Samir Haddad", "Property manager", 8, "Customer"),
    ("Lena Park", "Estates manager", 9, "Customer"),
    ("Owen Tierney", "Depot manager", 10, "Customer"),
    ("Grace Mbeki", "Practice manager", 11, "Customer"),
    ("Yuki Tanabe", "Head of stores", 12, "Customer"),
    ("Paul Deveraux", "Development manager", 13, "Customer"),
    ("Amara Singh", "Director of estates", 14, "Customer"),
    ("Nils Brandt", "Partner", 15, "Customer"),
    ("Carla Mendes", "Plant manager", 16, "Customer"),
    ("Joel Friedman", "Warehouse director", 17, "Customer"),
    ("Beatriz Lugo", "Owner", 18, "Customer"),
    ("Tom Achterberg", "Gallery director", 19, "Customer"),
    ("Wren Castellano", "Operations manager", 20, "Customer"),
    ("Elise Fontaine", "Interior designer", 0, "Qualified"),
    ("Andre Whitfield", "Purchasing manager", 1, "Qualified"),
    ("Mina Okafor", "Finance officer", 2, "Lead"),
    ("Jonas Pell", "Taproom manager", 4, "Qualified"),
    ("Sofia Marchetti", "Club manager", 6, "Lead"),
    ("Derek Lund", "Maintenance lead", 8, "Qualified"),
    ("Aisha Rahman", "Head teacher", 9, "Qualified"),
    ("Viktor Hale", "Night shift manager", 10, "Lead"),
    ("Colleen Burke", "Store designer", 12, "Qualified"),
    ("Mateo Silva", "Site manager", 13, "Lead"),
    ("Naomi Feld", "Head of nursing", 14, "Qualified"),
    ("Ravi Menon", "Project architect", 15, "Qualified"),
    ("Greta Olsen", "Safety manager", 16, "Lead"),
    ("Tariq Aziz", "Energy manager", 17, "Qualified"),
    ("Lucy Hartwell", "Restaurant manager", 18, "Lead"),
    ("Felix Aubert", "Exhibitions manager", 19, "Qualified"),
    ("Imani Brooks", "Packing supervisor", 20, "Lead"),
    ("Stefan Novak", "Facilities coordinator", 17, "Lead"),
    ("Claire Dunmore", "Procurement lead", 14, "Qualified"),
    ("Oscar Villanueva", "Harbor master", 5, "Qualified"),
    ("Hugo Lindgren", "Cafe owner", None, "Lead"),
    ("Maya Castellanos", "Theater manager", None, "Lead"),
    ("Peter Osei", "Property developer", None, "Lead"),
    ("Rosalind Keane", "Museum curator", None, "Lead"),
]

# name, organization, value, days until it closes, probability if it isn't the stage's usual one,
# and an activity logged along the way
OPEN_DEALS = {
    "New": [
        (
            "Lobby and corridor lighting",
            0,
            84_000,
            119,
            None,
            "Call",
            "They want the lobby to feel warmer in the evenings. Three hotels to begin with.",
        ),
        (
            "Boathouse floodlights",
            5,
            46_000,
            154,
            None,
            "Email",
            "Sent photos of the marina job so they can see the light spread.",
        ),
        (
            "Reading room refit",
            2,
            31_000,
            84,
            None,
            "Note",
            "Will need to go out to three suppliers. We're the first to quote.",
        ),
        (
            "Stairwell lighting",
            8,
            27_000,
            105,
            None,
            "Call",
            "Tenants have complained about dark stairs in two of the blocks.",
        ),
        (
            "Parking lot lights",
            1,
            22_500,
            70,
            None,
            "Email",
            "Asked for a plan of the parking lot and the current pole heights.",
        ),
        (
            "Studio spotlights",
            6,
            18_400,
            98,
            None,
            "Note",
            "Only the yoga studios for now. The weights room may follow.",
        ),
        (
            "Taproom sign",
            4,
            14_200,
            56,
            None,
            "Call",
            "Would like the sign up before the spring beer festival.",
        ),
        (
            "Treatment room lighting",
            3,
            9_800,
            168,
            None,
            "Note",
            "Dimmable, and no visible bulbs. Not urgent.",
        ),
        (
            "Stockroom sensors",
            7,
            6_400,
            49,
            None,
            "Email",
            "Explained how the motion sensors would cut the stockroom bill.",
        ),
    ],
    "Qualified": [
        (
            "Classroom LED upgrade",
            9,
            96_000,
            147,
            None,
            "Call",
            "Forty classrooms across two schools. Funding is confirmed for the summer.",
        ),
        (
            "Dock door lighting",
            10,
            38_000,
            -14,
            None,
            "Call",
            "Drivers can't see the dock edges at night, so this is a safety job.",
        ),
        (
            "Store lighting, 6 sites",
            12,
            72_000,
            91,
            None,
            "Note",
            "Wants one design that works in all six stores.",
        ),
        (
            "Workshop high bays",
            16,
            41_000,
            63,
            None,
            "Note",
            "Ceiling is 11 meters. We'll need to hire a lift.",
        ),
        (
            "Exam room panels",
            11,
            24_000,
            42,
            None,
            "Email",
            "Sent samples of the 4000K panels for the exam rooms.",
        ),
        (
            "Showroom track lighting",
            15,
            19_900,
            77,
            None,
            "Call",
            "The showroom is for a client, who has the final say on the finish.",
        ),
        (
            "Garden path lighting",
            13,
            17_500,
            112,
            40,
            "Email",
            "Shared the solar option. They liked it, so our chances look better.",
        ),
        (
            "Emergency lighting check",
            14,
            12_000,
            35,
            None,
            "Note",
            "Has to be done before their inspection.",
        ),
    ],
    "Proposal": [
        (
            "Warehouse LED upgrade",
            17,
            118_000,
            70,
            None,
            "Email",
            "Sent the proposal with the energy savings worked out over five years.",
        ),
        (
            "Dining room redesign",
            18,
            33_500,
            -7,
            35,
            "Call",
            "They like the design but think the price is high.",
        ),
        (
            "Cold store fixtures",
            1,
            52_000,
            41,
            None,
            "Note",
            "Fixtures must be rated to -25°C. Checked with the supplier.",
        ),
        (
            "Gym floor lighting",
            6,
            44_000,
            28,
            None,
            "Call",
            "Talked through the layout. They want it brighter over the free weights.",
        ),
        (
            "Maintenance, 2 years",
            13,
            36_000,
            103,
            None,
            "Email",
            "Sent the two-year plan with quarterly visits.",
        ),
        (
            "Packing line lighting",
            20,
            29_000,
            -21,
            None,
            "Call",
            "Waiting for their finance team to look at the proposal.",
        ),
        (
            "Gallery wall lighting",
            19,
            26_000,
            33,
            None,
            "Note",
            "Next exhibition opens in February, and they'd like it done by then.",
        ),
    ],
    "Negotiation": [
        (
            "Surgery wing refit",
            14,
            142_000,
            84,
            80,
            "Note",
            "Work must be done one operating room at a time.",
        ),
        (
            "Lighting controls",
            17,
            64_000,
            21,
            None,
            "Call",
            "They want training for the night team included in the price.",
        ),
        (
            "Exterior lighting",
            0,
            58_000,
            5,
            None,
            "Email",
            "Sent the final price, with the garden lights as an extra.",
        ),
        (
            "Night shift lighting",
            10,
            47_000,
            54,
            None,
            "Call",
            "Agreed on the fixtures. Still discussing payment terms.",
        ),
        (
            "Brewhouse fixtures",
            4,
            23_000,
            -9,
            None,
            "Email",
            "Asked for a decision on the sealed fixtures.",
        ),
        (
            "Maintenance, 1 year",
            9,
            18_000,
            12,
            None,
            "Note",
            "Contract is with the school board for signing.",
        ),
    ],
}

JOBS = [
    "Office lighting",
    "Entrance lighting",
    "Maintenance, 1 year",
    "Storage area LEDs",
    "Meeting room lighting",
    "Security lighting",
    "Hallway refit",
    "Display lighting",
    "Loading bay lights",
]

# Thousands of dollars won in each of the last 12 months, this month last
WON = [
    (24, 18),
    (31, 9, 18),
    (27, 24),
    (12, 33, 29),
    (38, 31),
    (22, 41, 14, 19),
    (36, 27),
    (19, 36),
    (28, 44, 11, 19),
    (52, 23, 15, 28),
    (34, 17, 26, 17),
    (39, 21, 11),
]

# stage it was lost from, thousands of dollars, days ago, and why, if anyone noted it
LOST = [
    ("Qualified", 26, 275, None),
    ("New", 14, 266, None),
    ("Proposal", 48, 240, None),
    ("Qualified", 19, 226, None),
    ("New", 21, 203, None),
    ("Negotiation", 37, 184, None),
    ("Qualified", 33, 171, None),
    ("New", 12, 163, None),
    ("Proposal", 29, 147, None),
    ("Qualified", 41, 127, None),
    ("New", 32, 112, "They've put all building work on hold until next year."),
    ("Proposal", 55, 99, "Went with a cheaper supplier. Said our design was better."),
    (
        "Qualified",
        16,
        80,
        "Their landlord is replacing the lights, so they don't need us.",
    ),
    ("New", 24, 71, "No budget this year. Suggested we try again in the spring."),
    (
        "Proposal",
        18,
        58,
        "They'll keep the current fixtures and change the bulbs themselves.",
    ),
    ("Negotiation", 46, 43, "We couldn't agree on the payment terms."),
    (
        "Qualified",
        22,
        29,
        "The project was given to the firm doing the rest of the refit.",
    ),
    ("New", 9, 8, "Too small a job to be worth the travel for either of us."),
]

# On the latest wins, newest first
WON_NOTES = [
    ("Email", "Sent the signed contract and the installation dates."),
    ("Call", "They signed. Installation takes two days."),
    ("Note", "Won on delivery time. The other supplier couldn't start until spring."),
    ("Email", "Confirmed the visit schedule for the year."),
    ("Call", "Happy with the test hallway, so they're going ahead with the rest."),
    ("Note", "The entrance has to stay open while we work."),
    ("Email", "Sent the camera and light positions for approval."),
    ("Call", "Agreed the price for all three floors."),
    ("Note", "They'd like the same fittings as the head office."),
    ("Email", "Shared the before and after photos from a similar job."),
    ("Call", "Approved on the phone. The paperwork will follow."),
    ("Note", "Asked us to come back next year for the second building."),
    ("Email", "Thanked them for the order and sent the care guide."),
]

# contact, type, days ago, time, description, days until the follow-up, next step, done
CONTACT_ACTIVITIES = [
    # The last few days
    (
        "Amara Singh",
        "Call",
        1,
        "10:45",
        "The board has approved the budget. They want work to start in April.",
        None,
        None,
        False,
    ),
    (
        "Yuki Tanabe",
        "Email",
        1,
        "09:10",
        "Sent the quote for all six stores.",
        None,
        None,
        False,
    ),
    (
        "Beatriz Lugo",
        "Note",
        4,
        "15:20",
        "Prefers warm light in the dining room. Keep the brass fittings.",
        None,
        None,
        False,
    ),
    (
        "Wren Castellano",
        "Call",
        8,
        "16:40",
        "Left a message about the overdue decision.",
        None,
        None,
        False,
    ),
    # Follow-ups still to do
    (
        "Beatriz Lugo",
        "Call",
        11,
        "11:15",
        "Went through the dining room quote. They want the brass fittings priced separately.",
        -4,
        "Send the revised quote",
        False,
    ),
    (
        "Theo Lindqvist",
        "Email",
        12,
        "14:05",
        "Sent the list of sealed fixtures for checking.",
        -2,
        "Ask about the delivery date",
        False,
    ),
    (
        "Owen Tierney",
        "Call",
        10,
        "08:50",
        "The budget for the dock doors is being reviewed this month.",
        -1,
        "Call back about the budget",
        False,
    ),
    (
        "Dana Whitlock",
        "Email",
        9,
        "13:30",
        "Sent the contract for the exterior lighting.",
        0,
        "Confirm the contract terms",
        False,
    ),
    (
        "Caleb Ortiz",
        "Call",
        13,
        "10:20",
        "Happy with the plan for the gym floor. Would like us to see the space again.",
        3,
        "Book the site visit",
        False,
    ),
    (
        "Joel Friedman",
        "Email",
        14,
        "15:45",
        "Asked which controls work with the panels they already have.",
        4,
        "Send the controls datasheet",
        False,
    ),
    (
        "Amara Singh",
        "Note",
        16,
        "12:10",
        "The emergency lighting has to be approved by the hospital's safety team.",
        18,
        "Share the fire safety report",
        False,
    ),
    (
        "Nils Brandt",
        "Call",
        15,
        "11:40",
        "Has two new clients who may need showroom lighting.",
        24,
        "Show him the new track lighting",
        False,
    ),
    (
        "Lena Park",
        "Email",
        18,
        "09:25",
        "Asked when the classrooms will be empty next year.",
        31,
        "Check the school holiday dates",
        False,
    ),
    (
        "Grace Mbeki",
        "Call",
        20,
        "16:15",
        "Wants the exam rooms done while the practice is closed.",
        45,
        "Agree on the installation date",
        False,
    ),
    # Follow-ups that are done
    (
        "Hannah Voss",
        "Call",
        34,
        "10:30",
        "Asked how long the display lights should last.",
        -27,
        "Send the warranty details",
        True,
    ),
    (
        "Samir Haddad",
        "Email",
        41,
        "14:20",
        "Sent a price for each stairwell.",
        -33,
        "Ask which blocks come first",
        True,
    ),
    (
        "Tariq Aziz",
        "Call",
        26,
        "13:10",
        "Wants to cut the warehouse energy bill by a third.",
        -19,
        "Send the savings estimate",
        True,
    ),
    # Everything else
    (
        "Elise Fontaine",
        "Note",
        47,
        "11:05",
        "Met at the hotel show. Chooses the fittings for all four hotels.",
        None,
        None,
        False,
    ),
    (
        "Andre Whitfield",
        "Email",
        38,
        "09:40",
        "Introduced ourselves and sent the catalog.",
        None,
        None,
        False,
    ),
    (
        "Jonas Pell",
        "Call",
        52,
        "15:30",
        "Would like the taproom to match the new label colors.",
        None,
        None,
        False,
    ),
    (
        "Aisha Rahman",
        "Note",
        63,
        "10:10",
        "Prefers to be contacted by email during term time.",
        None,
        None,
        False,
    ),
    (
        "Colleen Burke",
        "Email",
        29,
        "12:45",
        "Sent drawings of the standard store layout.",
        None,
        None,
        False,
    ),
    (
        "Naomi Feld",
        "Call",
        57,
        "14:50",
        "Explained which wards can't be without light, even for an hour.",
        None,
        None,
        False,
    ),
    (
        "Ravi Menon",
        "Note",
        44,
        "16:05",
        "Working on a showroom and a small theater. Worth staying in touch.",
        None,
        None,
        False,
    ),
    (
        "Oscar Villanueva",
        "Email",
        36,
        "08:35",
        "Sent the rules on lights that face the water.",
        None,
        None,
        False,
    ),
    (
        "Hugo Lindgren",
        "Call",
        22,
        "11:50",
        "Opening a second cafe in the spring. Heard about us from Beatriz.",
        None,
        None,
        False,
    ),
    (
        "Maya Castellanos",
        "Email",
        31,
        "13:55",
        "Asked for a price for the theater foyer.",
        None,
        None,
        False,
    ),
    (
        "Rosalind Keane",
        "Note",
        49,
        "10:55",
        "Planning a new wing. No date yet.",
        None,
        None,
        False,
    ),
]

MOST_RECENT_CHANGE = {"Surgery wing refit": 1, "Exam room panels": 7}


def sample_data(day: date) -> dict[str, list[dict]]:
    """Every row of every table, in an order that's safe to insert."""

    def ago(days: int, hour: int = 9, minute: int = 0) -> datetime:
        return datetime.combine(day - timedelta(days=days), time(hour, minute))

    organizations = [
        {
            "id": number,
            "name": name,
            "website": f"https://{web}.example.com" if web else None,
            "industry": industry,
            "notes": notes,
            "created_at": ago(700 - number),
        }
        for number, (name, web, industry, notes) in enumerate(ORGANIZATIONS, 1)
    ]

    contacts = []
    for number, (name, job_title, organization, status) in enumerate(CONTACTS, 1):
        web = ORGANIZATIONS[organization][1] if organization is not None else None
        address = f"{name.lower().replace(' ', '.')}@{f'{web}.' if web else ''}example.com"
        contacts.append(
            {
                "id": number,
                "name": name,
                "email": address if number % 11 else None,
                "phone": f"(206) 555-{100 + number:04}" if number % 7 else None,
                "job_title": job_title,
                "status": status,
                "organization_id": organization + 1 if organization is not None else None,
                "created_at": ago(660 - number),
            }
        )
    contact_ids = {contact["name"]: contact["id"] for contact in contacts}

    deals: list[dict] = []
    stage_changes: list[dict] = []
    activities: list[dict] = []

    def add_deal(
        name,
        organization,
        stage,
        value,
        probability,
        close,
        position,
        added,
        path,
        times,
    ):
        deal_id = len(deals) + 1
        deals.append(
            {
                "id": deal_id,
                "name": name,
                "organization_id": organization + 1,
                "contact_id": organization + 1,
                "stage": stage,
                "value": value,
                "probability": USUAL_PROBABILITY[stage] if probability is None else probability,
                "close_date": close,
                "furthest_stage": [step for step in ("New", *path) if step in OPEN_STAGES][-1],
                "position": position,
                "created_at": added,
            }
        )
        for before, after, moment in zip(("New", *path), path, times):
            stage_changes.append(
                {
                    "id": len(stage_changes) + 1,
                    "deal_id": deal_id,
                    "from_stage": before,
                    "to_stage": after,
                    "changed_at": moment,
                }
            )
        return deal_id

    def add_activity(
        type,
        description,
        moment,
        contact_id=None,
        deal_id=None,
        due=None,
        next_step=None,
        done=False,
    ):
        activities.append(
            {
                "id": len(activities) + 1,
                "type": type,
                "contact_id": contact_id,
                "deal_id": deal_id,
                "description": description,
                "happened_at": moment,
                "follow_up_date": day + timedelta(days=due) if due is not None else None,
                "next_step": next_step,
                "done": done,
                "created_at": moment,
            }
        )

    # Open deals: the further along, the longer ago they were added.
    for reached, stage in enumerate(OPEN_STAGES):
        for place, (
            name,
            organization,
            value,
            closes_in,
            probability,
            type,
            text,
        ) in enumerate(OPEN_DEALS[stage]):
            added = (9 + place * 6, 40 + place * 7, 75 + place * 9, 120 + place * 12)[reached]
            changed = MOST_RECENT_CHANGE.get(name, 9 + reached + place * 4)
            path = _path(stage, skips=place % 4 == 3)
            times = [
                ago(added - (added - changed) * step // len(path), 11, 20 + place)
                for step in range(1, len(path) + 1)
            ]
            deal_id = add_deal(
                name,
                organization,
                stage,
                value,
                probability,
                day + timedelta(days=closes_in),
                place,
                ago(added, 9, place * 5),
                path,
                times,
            )
            logged = (added + changed) // 2 if path else added
            add_activity(type, text, ago(logged, 10 + place % 5, 5 + place * 6), deal_id=deal_id)

    # Closed deals, oldest first within each stage. The newest goes at the top of its column.
    closed = [("Won", "Negotiation", value, close, None) for value, close in _wins(day)]
    closed += [
        ("Lost", stage, value, day - timedelta(days=days), why) for stage, value, days, why in LOST
    ]
    left = {stage: sum(one[0] == stage for one in closed) for stage in CLOSED_STAGES}
    for number, (stage, reached, value, close, why) in enumerate(closed):
        left[stage] -= 1
        position = left[stage]
        days_open = 45 + number * 17 % 60
        added = close - timedelta(days=days_open)
        path = [*_path(reached, skips=number % 4 == 1), stage]
        # A deal that closes on the day itself closes just after midnight, whatever the time is now.
        closing_time = time() if close == day else time(10 + number % 5, number * 7 % 60)
        times = [
            datetime.combine(added + timedelta(days=days_open * step // len(path)), time(14, 30))
            for step in range(1, len(path))
        ]
        deal_id = add_deal(
            JOBS[number * 5 % len(JOBS)],
            (number * 8 + 3) % len(ORGANIZATIONS),
            stage,
            value * 1000,
            None,
            close,
            position,
            datetime.combine(added, time(9, number % 60)),
            path,
            [*times, datetime.combine(close, closing_time)],
        )
        midway = datetime.combine(close - timedelta(days=days_open // 4), time(15, number % 60))
        if why:
            add_activity("Note", why, datetime.combine(close, time(9, 30)), deal_id=deal_id)
        elif stage == "Won" and position < len(WON_NOTES):
            type, text = WON_NOTES[position]
            add_activity(type, text, midway, deal_id=deal_id)

    for name, type, days, at, text, due, next_step, done in CONTACT_ACTIVITIES:
        hour, minute = map(int, at.split(":"))
        add_activity(
            type,
            text,
            ago(days, hour, minute),
            contact_ids[name],
            None,
            due,
            next_step,
            done,
        )

    return {
        "organizations": organizations,
        "contacts": contacts,
        "deals": deals,
        "activities": activities,
        "stage_changes": stage_changes,
    }


def _path(stage: str, skips: bool) -> list[str]:
    """The stages a deal moved through after New. Some deals skip Qualified."""
    path = list(OPEN_STAGES[1 : OPEN_STAGES.index(stage) + 1])
    return path[1:] if skips and len(path) > 1 else path


def _wins(day: date) -> list[tuple[int, date]]:
    """Each win's value in thousands, and the day it closed, oldest first."""
    this_month = day.year * 12 + day.month - 1
    wins = []
    for back, values in zip(range(11, -1, -1), WON):
        month = this_month - back
        for number, value in enumerate(values):
            number_in_month = 5 + number * 7
            if back == 0:
                # Early in a month, this month's wins move up so that none is still to come.
                number_in_month = min(3 + number * 6, max(1, day.day - 1))
            wins.append((value, date(month // 12, month % 12 + 1, number_in_month)))
    return wins
