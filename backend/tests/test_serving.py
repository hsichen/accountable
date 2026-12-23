import pytest


@pytest.fixture
def built(tmp_path, monkeypatch):
    """A stand-in for the built frontend."""
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text("<title>Accountable</title>")
    (folder / "assets" / "app.js").write_text("console.log('app')")
    (tmp_path / "secret.txt").write_text("outside the folder")
    monkeypatch.setenv("ACCOUNTABLE_FRONTEND", str(folder))
    return folder


@pytest.mark.parametrize("address", ["/", "/deals/12", "/pipeline", "/no/such/page"])
def test_every_address_the_app_handles_gets_the_app(api, built, address):
    response = api.signed_out().client.get(address)
    assert response.status_code == 200
    assert "<title>Accountable</title>" in response.text


def test_a_file_of_the_app_is_served_as_itself(api, built):
    response = api.signed_out().client.get("/assets/app.js")
    assert response.text == "console.log('app')"


def test_nothing_outside_the_built_app_is_served(api, built):
    response = api.signed_out().client.get("/assets/%2e%2e/%2e%2e/secret.txt")
    assert "outside the folder" not in response.text


def test_an_unknown_api_address_is_still_not_found(api, built):
    assert api.signed_out().client.get("/api/nope").status_code == 404
    assert api.client.get("/api").status_code == 404


def test_without_a_built_app_nothing_is_served_outside_the_api(api, tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_FRONTEND", str(tmp_path / "not-built"))
    assert api.signed_out().client.get("/").status_code == 404
