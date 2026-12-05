"""Tells the app which Play Store version is current, so it can show an "update available" pop-up.
Set these on Railway (backend service > Variables) after each new release reaches Google Play:
  ANDROID_LATEST_VERSION   e.g. 0.5.0   newest version live on Google Play (empty = no store prompt)
  ANDROID_MIN_VERSION      e.g. 0.4.0   anything older MUST update (empty = never forced)
  UPDATE_MESSAGE           optional text shown in the pop-up
  PLAY_STORE_URL           optional, defaults to this app's Play Store page"""
import os

from fastapi import APIRouter

router = APIRouter(prefix="/app-version", tags=["app-version"])

DEFAULT_URL = "https://play.google.com/store/apps/details?id=opportunitygenie.org"


@router.get("")
def app_version():
    return {
        "latest": os.getenv("ANDROID_LATEST_VERSION", "").strip(),
        "min": os.getenv("ANDROID_MIN_VERSION", "").strip(),
        "url": os.getenv("PLAY_STORE_URL", "").strip() or DEFAULT_URL,
        "message": os.getenv("UPDATE_MESSAGE", "").strip(),
    }
