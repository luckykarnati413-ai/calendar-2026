"""Public data only. Reader preferences never enter this module."""
import concurrent.futures
import html
import json
import re
import threading
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

sources = [
 ('Geopolitics','BBC World','https://feeds.bbci.co.uk/news/world/rss.xml'),
 ('Geopolitics','Al Jazeera','https://www.aljazeera.com/xml/rss/all.xml'),
 ('India','The Hindu','https://www.thehindu.com/news/national/feeder/default.rss'),
 ('India','Indian Express','https://indianexpress.com/section/india/feed/'),
 ('Markets','Economic Times','https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms'),
 ('Markets','The Hindu','https://www.thehindu.com/business/markets/feeder/default.rss'),
 ('AI','TechCrunch','https://techcrunch.com/category/artificial-intelligence/feed/'),
 ('AI','The Decoder','https://the-decoder.com/feed/'),
 ('Technology','BBC Technology','https://feeds.bbci.co.uk/news/technology/rss.xml'),
 ('Technology','Ars Technica','https://feeds.arstechnica.com/arstechnica/index'),
 ('Economy','Economic Times','https://economictimes.indiatimes.com/news/economy/rssfeeds/1373380680.cms'),
 ('Economy','The Hindu','https://www.thehindu.com/business/Economy/feeder/default.rss'),
 ('Science','BBC Science','https://feeds.bbci.co.uk/news/science_and_environment/rss.xml'),
 ('Science','NASA','https://www.nasa.gov/feed/'),
 ('Business','BBC Business','https://feeds.bbci.co.uk/news/business/rss.xml'),
 ('Business','The Hindu','https://www.thehindu.com/business/feeder/default.rss'),
 ('AI research','MIT News','https://news.mit.edu/rss/topic/artificial-intelligence2'),
 ('AI research','Google Research','https://research.google/blog/rss/'),
 ('AI releases','OpenAI','https://openai.com/news/rss.xml'),
 ('AI releases','Google AI','https://blog.google/technology/ai/rss/'),
]
symbols={'Nifty 50':'^NSEI','Sensex':'^BSESN','Nasdaq':'^IXIC','S&P 500':'^GSPC',
         'Gold':'GC=F','Silver':'SI=F','WTI crude':'CL=F','Bitcoin':'BTC-USD','Ethereum':'ETH-USD','USD/INR':'INR=X'}

def fetch(url):
    req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; LifeOS Reader)'})
    with urllib.request.urlopen(req,timeout=6) as r:
        return r.read(4000000)

def read(spec):
    topic,source,url=spec
    raw=fetch(url)
    if b'<!ENTITY' in raw: return []
    rows=[]
    for item in ET.fromstring(raw).findall('.//item')[:50]:
        try:
            link=item.findtext('link','').strip()
            stamp=parsedate_to_datetime(item.findtext('pubDate')).timestamp()
            title=html.unescape(item.findtext('title','')).strip()
            if not link.startswith('https://') or not title or stamp>time.time()+120: continue
            if topic=='AI releases' and not re.search(r'\b(introducing|introduces|announc\w+|launch\w*|new|available|release\w*|rolling out|updates?|now|meet|unveil\w*)\b',title,re.I): continue
            description=html.unescape(re.sub(r'<[^>]*>', ' ', item.findtext('description','')))
            description=' '.join(description.split())
            first=re.split(r'(?<=[.!?])\s+',description)[0]
            excerpt=''
            if first and first.casefold()!=title.casefold() and len(first)>35 and 'http' not in first:
                words=first.split()
                excerpt=' '.join(words[:23])[:190]
                if len(excerpt)<len(first): excerpt=excerpt.rstrip('.,')+'…'
            rows.append(dict(topic=topic,source=source,url=link,title=title[:240],time=stamp,excerpt=excerpt))
            if len(rows)==15: break
        except (ValueError,TypeError,OverflowError): continue
    return rows

def quote(name):
    url='https://query1.finance.yahoo.com/v8/finance/chart/'+urllib.parse.quote(symbols[name])+'?interval=1d&range=5d'
    data=json.loads(fetch(url))['chart']['result'][0]
    meta=data['meta']
    closes=data['indicators']['quote'][0]['close']
    prior=next((x for x in reversed(closes[:-1]) if x),None)
    price=meta['regularMarketPrice']
    return dict(name=name,price=price,time=meta['regularMarketTime'],change=round(100*(price/prior-1),2) if prior else None)

lock=threading.Lock()
stamp=0
def briefing():
    global stamp,cache
    with lock:
        if time.time()-stamp>=300:
            stories,quotes,failed=[],[],[]
            with concurrent.futures.ThreadPoolExecutor(16) as pool:
                jobs={pool.submit(read,s):s[0]+' / '+s[1] for s in sources}
                jobs.update({pool.submit(quote,k):k for k in symbols})
                for job,label in jobs.items():
                    try:
                        result=job.result()
                        if not result: failed.append(label)
                        elif isinstance(result,list): stories.extend(result)
                        else: quotes.append(result)
                    except Exception: failed.append(label)
            cache=json.dumps(dict(stories=stories,quotes=quotes,failed=failed,updated=time.time(),
                         publishers=list(dict.fromkeys(x[1] for x in sources)))).encode()
            stamp=time.time()
        return cache

if __name__ == '__main__':
    # Public RSS and market metadata only. Never read the browser vault.
    data = json.loads(briefing())
    for story in data['stories']:
        story.pop('excerpt', None)
    print(json.dumps(data))
