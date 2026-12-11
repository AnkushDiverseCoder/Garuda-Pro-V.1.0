"""
sectors.py — index/sector → constituent stocks for the Heat Map.
A plain, easy-to-edit list. To adjust a group, just edit its stock list here.
(Kite has no "index constituents" API, so we keep this small map ourselves.)
Unknown/renamed symbols are skipped automatically, so a stale name never breaks
the heat map.
"""

NIFTY50 = [
    "ADANIENT", "ADANIPORTS", "APOLLOHOSP", "ASIANPAINT", "AXISBANK",
    "BAJAJ-AUTO", "BAJFINANCE", "BAJAJFINSV", "BEL", "BHARTIARTL",
    "BPCL", "BRITANNIA", "CIPLA", "COALINDIA", "DRREDDY",
    "EICHERMOT", "GRASIM", "HCLTECH", "HDFCBANK", "HDFCLIFE",
    "HEROMOTOCO", "HINDALCO", "HINDUNILVR", "ICICIBANK", "INDUSINDBK",
    "INFY", "ITC", "JSWSTEEL", "KOTAKBANK", "LT",
    "M&M", "MARUTI", "NESTLEIND", "NTPC", "ONGC",
    "POWERGRID", "RELIANCE", "SBILIFE", "SBIN", "SHRIRAMFIN",
    "SUNPHARMA", "TATACONSUM", "TATAMOTORS", "TATASTEEL", "TCS",
    "TECHM", "TITAN", "TRENT", "ULTRACEMCO", "WIPRO",
]

NIFTY_NEXT50 = [
    "ABB", "ADANIENSOL", "ADANIGREEN", "ADANIPOWER", "AMBUJACEM",
    "DMART", "BAJAJHLDNG", "BANKBARODA", "BERGEPAINT", "BOSCHLTD",
    "CANBK", "CGPOWER", "CHOLAFIN", "COLPAL", "DABUR",
    "DIVISLAB", "DLF", "GAIL", "GODREJCP", "HAVELLS",
    "HAL", "ICICIGI", "ICICIPRULI", "INDIGO", "IOC",
    "IRFC", "JINDALSTEL", "JIOFIN", "JSWENERGY", "LICI",
    "LTIM", "LODHA", "MARICO", "MOTHERSON", "NAUKRI",
    "NMDC", "PIDILITIND", "PFC", "PNB", "RECLTD",
    "SIEMENS", "SRF", "TATAPOWER", "TORNTPHARM", "TVSMOTOR",
    "UNITDSPR", "VBL", "VEDL", "ZOMATO", "ZYDUSLIFE",
]

SECTORS: dict[str, list[str]] = {
    "Nifty 50": NIFTY50,
    "Nifty Next 50": NIFTY_NEXT50,
    "Nifty 100": NIFTY50 + NIFTY_NEXT50,
    "Nifty Bank": [
        "HDFCBANK", "ICICIBANK", "SBIN", "KOTAKBANK", "AXISBANK", "INDUSINDBK",
        "BANKBARODA", "PNB", "AUBANK", "FEDERALBNK", "IDFCFIRSTB", "CANBK",
    ],
    "Nifty IT": [
        "TCS", "INFY", "HCLTECH", "WIPRO", "TECHM", "LTIM", "PERSISTENT",
        "COFORGE", "MPHASIS", "LTTS",
    ],
    "Nifty Auto": [
        "MARUTI", "TATAMOTORS", "M&M", "BAJAJ-AUTO", "EICHERMOT", "HEROMOTOCO",
        "TVSMOTOR", "ASHOKLEY", "BHARATFORG", "MOTHERSON", "BALKRISIND", "MRF",
    ],
    "Nifty FMCG": [
        "HINDUNILVR", "ITC", "NESTLEIND", "VBL", "BRITANNIA", "TATACONSUM",
        "GODREJCP", "DABUR", "MARICO", "COLPAL", "UBL",
    ],
    "Nifty Pharma": [
        "SUNPHARMA", "CIPLA", "DRREDDY", "DIVISLAB", "TORNTPHARM", "ZYDUSLIFE",
        "LUPIN", "AUROPHARMA", "ALKEM", "BIOCON",
    ],
    "Nifty Metal": [
        "TATASTEEL", "HINDALCO", "JSWSTEEL", "VEDL", "JINDALSTEL", "ADANIENT",
        "SAIL", "NMDC", "HINDZINC", "NATIONALUM",
    ],
    "Nifty Energy": [
        "RELIANCE", "NTPC", "POWERGRID", "ONGC", "COALINDIA", "BPCL", "IOC",
        "GAIL", "TATAPOWER", "ADANIGREEN",
    ],
    "Nifty Financial Services": [
        "HDFCBANK", "ICICIBANK", "BAJFINANCE", "BAJAJFINSV", "KOTAKBANK",
        "AXISBANK", "SBIN", "HDFCLIFE", "SBILIFE", "SHRIRAMFIN",
    ],
    "Nifty PSU Bank": [
        "SBIN", "BANKBARODA", "PNB", "CANBK", "UNIONBANK", "INDIANB",
        "BANKINDIA", "MAHABANK", "CENTRALBK", "IOB",
    ],
    "Nifty Realty": [
        "DLF", "GODREJPROP", "OBEROIRLTY", "PRESTIGE", "PHOENIXLTD", "BRIGADE",
        "LODHA", "SOBHA",
    ],
}
