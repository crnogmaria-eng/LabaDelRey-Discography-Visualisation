import pandas as pd
import re

df = pd.read_csv("data/ldr_discography_released.csv")

df["song_release_date"] = pd.to_datetime(df["song_release_date"], errors="coerce")
df["year"] = df["song_release_date"].dt.year
df["song_page_views"] = pd.to_numeric(df["song_page_views"], errors="coerce").fillna(0)

df["lyrics_word_count"] = df["song_lyrics"].fillna("").apply(
    lambda x: len(re.findall(r"\b\w+\b", str(x)))
)

df = df.dropna(subset=["song_title", "album_title", "year"])

df.to_csv("data/lana_final.csv", index=False)

print("Gotovo!")
print("Broj pjesama:", len(df))
print(df[["song_title", "album_title", "year", "song_page_views", "lyrics_word_count"]].head())