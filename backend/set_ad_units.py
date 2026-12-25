"""Saves the correct AdMob ad unit IDs into the live database.
Run from the backend folder with DATABASE_URL set to the Railway PUBLIC url:
    python set_ad_units.py            # shows what would change
    python set_ad_units.py --commit   # saves
Ad unit IDs are public identifiers (they ship inside the app), not secrets."""
import sys

PUB = "ca-app-pub-9273621287213519"
WANTED = {
    "ads_enabled": "true",
    "admob_banner_unit_id_android": f"{PUB}/2033911552",
    "admob_interstitial_unit_id_android": f"{PUB}/5418674095",
    "admob_app_open_unit_id_android": f"{PUB}/2070370302",
    "admob_native_unit_id_android": f"{PUB}/5223930109",
    # The app is Android-only for now; empty values make the app ignore these.
    "admob_banner_unit_id_ios": "",
    "admob_interstitial_unit_id_ios": "",
    "admob_app_open_unit_id_ios": "",
    "admob_native_unit_id_ios": "",
}


def main():
    commit = "--commit" in sys.argv
    from app.database import SessionLocal
    from app.models import AppSetting
    db = SessionLocal()
    try:
        for key, value in WANTED.items():
            row = db.query(AppSetting).filter(AppSetting.key == key).first()
            before = row.value if row else None
            if (before or "") == value:
                print(f"  same    {key}")
                continue
            print(f"  {'SET' if commit else 'would set'}  {key}: {before!r} -> {value!r}")
            if commit:
                if not row:
                    row = AppSetting(key=key)
                    db.add(row)
                row.value = value
        if commit:
            db.commit()
            print("Saved.")
        else:
            print("\nDry run only. Re-run with --commit to save.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
