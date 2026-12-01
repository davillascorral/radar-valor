# Radar de valor S&P 500. Lee la lista del S&P 500 (github.com/datasets) y Yahoo Finance (yfinance).
#   python3 actualizar.py datos   -> acciones.json y pendientes.txt (usa avisos_previos.json y comentarios_previos.json si existen)
#   python3 actualizar.py cierre  -> comentarios.json, avisos.json y resumen.txt (usa además nuevos.json si existe)
import io, json, os, sys, time, datetime as dt
from concurrent.futures import ThreadPoolExecutor
import numpy as np, pandas as pd

LISTA = "https://raw.githubusercontent.com/datasets/s-and-p-500-companies/main/data/constituents.csv"
ES = {"Information Technology": "Tecnología", "Health Care": "Salud", "Financials": "Finanzas",
      "Consumer Discretionary": "Consumo cíclico", "Consumer Staples": "Consumo básico", "Industrials": "Industria",
      "Energy": "Energía", "Utilities": "Servicios públicos", "Real Estate": "Inmobiliario", "Materials": "Materiales",
      "Communication Services": "Comunicaciones"}
REC = {"strong_buy": "Compra fuerte", "buy": "Compra", "hold": "Mantener", "underperform": "Infraponderar", "sell": "Venta"}
CAUSAS = ("Externa", "Mixta", "Negocio", "Ciclo")
DTO_HIST, CALIDAD_MIN = -0.15, 4  # aviso: PER >=15% bajo su mediana 5 años y calidad >=4 de 5
CADUCA = 30  # días tras los que se vuelve a investigar la causa de una caída


def num(x, d=2):
    try:
        x = float(x)
        return round(x, d) if np.isfinite(x) else None
    except Exception:
        return None


def leer(ruta):
    try:
        return json.load(open(ruta, encoding="utf-8"))["rows"]
    except Exception as ex:
        print("Sin", ruta, ex, file=sys.stderr)
        return []


def una(sym):
    import yfinance as yf
    for intento in range(4):
        try:
            t = yf.Ticker(sym)
            i = t.info
            if not i.get("currentPrice"):
                raise ValueError("sin precio")
            ed = t.get_earnings_dates(limit=32)
            e = ed["Reported EPS"].dropna() if ed is not None else pd.Series(dtype=float)
            e.index = pd.to_datetime(e.index, utc=True).tz_localize(None)
            fut = pd.to_datetime(ed.index, utc=True).tz_localize(None) if ed is not None else pd.DatetimeIndex([])
            fut = fut[fut >= pd.Timestamp.today().normalize()]  # próxima presentación de resultados
            i["_res"] = str(fut.min())[:10] if len(fut) else None
            if not i["_res"] and (i.get("earningsTimestampStart") or 0) > time.time():
                i["_res"] = str(dt.date.fromtimestamp(i["earningsTimestampStart"]))
            try:
                ee, rv = t.earnings_estimate.loc["+1y"], t.revenue_estimate.loc["+1y"]
                est = (ee.get("avg"), ee.get("growth"), rv.get("growth"))
            except Exception:
                est = (None, None, None)
            try:  # compras y ventas de directivos en mercado, últimos 6 meses (no cuentan retribuciones ni opciones)
                it = t.insider_transactions
                it = it[pd.to_datetime(it["Start Date"]) >= pd.Timestamp.today() - pd.DateOffset(months=6)]
                co, ve = it[it["Text"].str.startswith("Purchase")], it[it["Text"].str.startswith("Sale")]
                top = co.loc[co["Value"].idxmax()] if co["Value"].notna().any() else None
                ins = (len(co), co["Insider"].nunique(), co["Value"].sum() / 1e6, ve["Value"].sum() / 1e6,
                       str(co["Start Date"].max())[:10] if len(co) else None,
                       f'{str(top["Insider"]).title()} ({top["Position"]})' if top is not None else None)
            except Exception:
                ins = (None,) * 6
            return sym, i, e[~e.index.duplicated()].sort_index(), est, ins
        except Exception as ex:
            err = ex
            time.sleep(3 * (intento + 1))
    print("FALLO", sym, err, file=sys.stderr)
    return sym, None, None, None, None


def datos():
    import requests, yfinance as yf
    lista = pd.read_csv(io.StringIO(requests.get(LISTA, timeout=30).text))
    lista["y"] = lista["Symbol"].str.replace(".", "-", regex=False)
    syms = lista["y"].tolist()
    px = yf.download(syms, period="6y", interval="1mo", auto_adjust=False, progress=False, threads=True)["Close"]
    dia = yf.download(syms, period="1y", interval="1d", auto_adjust=False, progress=False, threads=True)["Close"]
    with ThreadPoolExecutor(6) as ex:
        res = {s: (i, e, est, ins) for s, i, e, est, ins in ex.map(una, syms) if i}
    if len(res) < 0.85 * len(syms):
        sys.exit(f"Solo {len(res)} de {len(syms)} valores: no se publica")
    hoy = dt.date.today()
    filas = []
    for _, r in lista.iterrows():
        s = r["y"]
        if s not in res:
            continue
        i, e, est, ins = res[s]
        precio = i["currentPrice"]
        # BPA de los últimos 12 meses: suma de 4 trimestres publicados (BPA ajustado, como el consenso)
        ttm = e.rolling(4).sum()
        ttm[(e.index.to_series().diff(3).dt.days > 320).values] = np.nan
        bpa = ttm.iloc[-1] if len(ttm) else np.nan
        per = precio / bpa if bpa > 0 else np.nan
        if not np.isfinite(per) and (i.get("trailingPE") or 0) > 0:
            per = i["trailingPE"]
        p = px[s].dropna().iloc[-61:-1] if s in px else pd.Series(dtype=float)  # 60 meses cerrados
        hist = []
        if len(ttm):
            for f, c in p.items():
                b = ttm.asof(f + pd.offsets.MonthEnd(0))
                hist.append(c / b if b and b > 0 else np.nan)
        h = pd.Series(hist, dtype=float)
        h[h > 150] = np.nan
        per_hist = h.median() if h.notna().sum() >= 24 else np.nan
        antes = lambda a: ttm.asof(pd.Timestamp(hoy) - pd.DateOffset(years=a)) if len(ttm) else np.nan
        crec = lambda b0: num((bpa / b0 - 1) * 100, 0) if b0 and b0 > 0 and bpa > 0 else None
        c = dia[s].dropna() if s in dia else pd.Series(dtype=float)
        var = lambda n: num((precio / c.iloc[-1 - n] - 1) * 100, 0) if len(c) > n else None
        maxi = max(i.get("fiftyTwoWeekHigh") or 0, c.max() if len(c) else 0)
        fwd, de, obj = i.get("forwardPE"), i.get("debtToEquity"), i.get("targetMeanPrice")
        filas.append(dict(
            ticker=r["Symbol"], nombre=r["Security"], sector=ES.get(r["GICS Sector"], r["GICS Sector"]),
            precio=num(precio), cap=num((i.get("marketCap") or 0) / 1e9, 1), per=num(per, 1),
            per_fwd=num(fwd, 1) if fwd and fwd > 0 else None, per_hist=num(per_hist, 1),
            roe=num((i.get("returnOnEquity") or np.nan) * 100, 1), margen=num((i.get("profitMargins") or np.nan) * 100, 1),
            deuda=num(de / 100, 2) if de is not None else None,
            benef_pos=num(h.notna().mean() * 100, 0) if len(h) else None, bpa_crec=crec(antes(5)),
            objetivo=num(obj), obj_min=num(i.get("targetLowPrice")), obj_max=num(i.get("targetHighPrice")),
            potencial=num((obj / precio - 1) * 100, 0) if obj else None, analistas=num(i.get("numberOfAnalystOpinions"), 0),
            consenso=REC.get(i.get("recommendationKey")),
            bpa_est=num(est[0]), bpa_est_crec=num((est[1] or np.nan) * 100, 0), ventas_est_crec=num((est[2] or np.nan) * 100, 0),
            var_1m=var(21), var_3m=var(63), var_6m=var(126), var_12m=var(len(c) - 1) if len(c) > 200 else None,
            dto_max=num((precio / maxi - 1) * 100, 0) if maxi else None, bpa_12m=crec(antes(1)),
            ins_compras=num(ins[0], 0), ins_compradores=num(ins[1], 0), ins_compra_m=num(ins[2]), ins_ventas_m=num(ins[3]),
            ins_ultima=ins[4], ins_quien=ins[5],
            hist=",".join("" if not np.isfinite(v) else f"{v:.1f}" for v in hist),
            div_anual=num(i.get("dividendRate") or 0), div_rent=num((i.get("dividendRate") or 0) / precio * 100, 1),
            div_payout=num((i.get("payoutRatio") or np.nan) * 100, 0), div_rent_5a=num(i.get("fiveYearAvgDividendYield"), 1),
            div_ex=str(dt.date.fromtimestamp(i["exDividendDate"])) if i.get("exDividendDate") and i.get("dividendRate") else None,
            resultados=i.get("_res"), precios=",".join(f"{v:.2f}" for v in p)))
    d = pd.DataFrame(filas)
    med = d.groupby("sector")[["per", "per_fwd"]].median()
    d["per_sector"] = d["sector"].map(med["per"]).round(1)
    d["fwd_sector"] = d["sector"].map(med["per_fwd"]).round(1)
    d["dto_hist"] = ((d["per"] / d["per_hist"] - 1) * 100).round(0)
    d["dto_sector"] = ((d["per"] / d["per_sector"] - 1) * 100).round(0)
    fin = d["sector"].eq("Finanzas")  # en bancos y aseguradoras la deuda no es comparable: no puntúa en contra
    d["calidad"] = ((d["roe"] >= 15).astype(int) + (d["margen"] >= 10) + ((d["deuda"] <= 1) | (fin & d["deuda"].isna()))
                    + (d["benef_pos"] >= 100) + (d["bpa_crec"] > 0)).astype(int)
    bajo = (d["per"] > 0) & (d["per"] < d["per_sector"]) & (d["calidad"] >= CALIDAD_MIN)
    barata = bajo & (d["dto_hist"] <= DTO_HIST * 100) & (d["per_fwd"] <= d["per"])
    d["senal"] = np.where(barata, "Barata", np.where(bajo & (d["dto_hist"] < 0), "Vigilar", ""))
    previos = {a["ticker"]: a["desde"] for a in leer("avisos_previos.json")}
    d["desde"] = [previos.get(t, str(hoy)) if s == "Barata" else None for t, s in zip(d["ticker"], d["senal"])]
    d["fecha"] = str(hoy)
    d = d.astype(object).where(d.notna(), None)
    meta = [{"label": "actualizar.py", "value": open(__file__, encoding="utf-8").read(), "type": "code", "lang": "python"},
            {"label": "Fuentes", "value": "Yahoo Finance (yfinance) y lista S&P 500 de github.com/datasets"},
            {"label": "Valores", "value": f"{len(d)} de {len(syms)}"}]
    json.dump({"rows": d.to_dict("records"), "meta": meta}, open("acciones.json", "w"), ensure_ascii=False, allow_nan=False)
    com = {c["ticker"]: c.get("fecha", "") for c in leer("comentarios_previos.json")}
    limite = str(hoy - dt.timedelta(days=CADUCA))
    av = d[d["senal"] == "Barata"].sort_values("dto_hist")
    pend = [f"{a.ticker} | {a.nombre} | {a.sector} | 12 meses {a.var_12m}% | desde máximo {a.dto_max}% | PER {a.per} vs mediana {a.per_hist}"
            for a in av.itertuples() if com.get(a.ticker, "") < limite]
    open("pendientes.txt", "w").write("\n".join(pend))
    print(f"Valores: {len(d)}. Baratas: {len(av)}. Pendientes de comentar: {len(pend)}")
    print("\n".join(pend))


def cierre():
    d = pd.DataFrame(json.load(open("acciones.json", encoding="utf-8"))["rows"])
    hoy = d["fecha"].iloc[0]
    com = {c["ticker"]: c for c in leer("comentarios_previos.json")}
    for c in leer("nuevos.json"):
        if c.get("causa") in CAUSAS and c.get("comentario") and c.get("ticker") in set(d["ticker"]):
            com[c["ticker"]] = c
            com[c["ticker"]]["fecha"] = hoy
        else:
            print("Comentario descartado:", c.get("ticker"), file=sys.stderr)
    av = d[d["senal"] == "Barata"].sort_values("dto_hist").copy()
    campos = ["ticker", "fecha", "causa", "comentario", "fuente1", "url1", "fuente2", "url2"]
    web = lambda u: u if isinstance(u, str) and u.startswith("https://") else None
    filas = []
    for t in av["ticker"]:
        if t in com:
            c = {k: com[t].get(k) for k in campos}
            c["url1"], c["url2"] = web(c["url1"]), web(c["url2"])
            filas.append(c)
    nota = [{"label": "Cómo se hace", "value": "Comentarios redactados por Claude a partir de noticias públicas; las fuentes van en cada fila."}]
    json.dump({"rows": filas, "meta": nota}, open("comentarios.json", "w"), ensure_ascii=False, allow_nan=False)
    av["causa"] = [com.get(t, {}).get("causa") for t in av["ticker"]]
    cols = ["ticker", "nombre", "sector", "precio", "per", "per_fwd", "per_hist", "dto_hist", "per_sector", "dto_sector",
            "calidad", "causa", "var_12m", "potencial", "ins_compras", "ins_compra_m", "div_rent", "resultados", "desde"]
    av = av.astype(object).where(av.notna(), None)
    json.dump({"rows": av[cols].to_dict("records"), "meta": [{"label": "Fuentes", "value": "Yahoo Finance (yfinance)"}]},
              open("avisos.json", "w"), ensure_ascii=False, allow_nan=False)
    previos = {a["ticker"] for a in leer("avisos_previos.json")}
    nuevas = [t for t in av["ticker"] if t not in previos]
    salen = sorted(previos - set(av["ticker"]))
    txt = [f"Fecha {hoy}. Valores: {len(d)}. Baratas: {len(av)}. Nuevas: {', '.join(nuevas) or 'ninguna'}. Salen: {', '.join(salen) or 'ninguna'}."]
    for a in av.itertuples():
        c = com.get(a.ticker, {})
        txt.append(f"{a.ticker} {a.nombre}: PER {a.per} (su mediana 5 años {a.per_hist}, {a.dto_hist:+.0f}%; sector {a.per_sector}), "
                   f"PER forward {a.per_fwd}, 12 meses {a.var_12m}%, potencial analistas {a.potencial}%, "
                   f"compras de directivos en 6 meses: {a.ins_compras} ({a.ins_compra_m} M$), "
                   f"dividendo {a.div_rent}%, próximos resultados {a.resultados}. "
                   f"Causa: {c.get('causa', 'sin comentar')}. {c.get('comentario', '')}")
    open("resumen.txt", "w").write("\n".join(txt))
    print("\n".join(txt))


{"datos": datos, "cierre": cierre}[sys.argv[1]]()
