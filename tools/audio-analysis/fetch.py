import json, sys, urllib.parse, urllib.request, os, time, urllib.error
out = sys.argv[1]
titles = ["Fireworks in distance 1.ogg","Fireworks in distance 2.ogg","Fireworks in distance 3.ogg","Fireworks in distance 4.ogg","Fireworks in distance 5.ogg","Fireworks in distance 6.ogg","Fireworks in Rome 01.ogg","Fireworks in Rome 10.ogg","Fireworks.ogg","Fireworks piece.ogg","Fireworks nijmegen 2009.ogg","Silvester fireworks from the street 02 cool stuff.ogg","Uetersen Feuerwerk Jahreswechsel 2011-2012 01.ogg"]
q = "|".join("File:"+t for t in titles)
url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action":"query","titles":q,"prop":"imageinfo","iiprop":"url|size|mime|extmetadata","format":"json"})
req = urllib.request.Request(url, headers={"User-Agent":"audio-analysis-script/1.0"})
d = json.load(urllib.request.urlopen(req))
for p in d["query"]["pages"].values():
    ii = p.get("imageinfo",[None])[0]
    if not ii: print("missing", p["title"]); continue
    md = ii["extmetadata"]
    lic = md.get("LicenseShortName",{}).get("value","?")
    name = p["title"].replace("File:","").replace(" ","_")
    path = os.path.join(out, name)
    if os.path.exists(path): print("have", name); continue
    r = urllib.request.Request(ii["url"], headers={"User-Agent":"audio-analysis-script/1.0"})
    for attempt in range(4):
        try:
            open(path,"wb").write(urllib.request.urlopen(r).read()); break
        except urllib.error.HTTPError as e:
            print("retry", name, e.code); time.sleep(8 * (attempt + 1))
    else:
        print("failed", name); continue
    time.sleep(4)
    print(f'{name} | {ii["size"]//1024} KB | {lic} | {md.get("Artist",{}).get("value","?")[:50]}')
