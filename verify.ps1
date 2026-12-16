$browser="C:\Program Files\Google\Chrome\Application\chrome.exe"
$url=([Uri](Resolve-Path check.html).Path).AbsoluteUri
& $browser --headless=new --no-first-run --disable-gpu --disable-background-networking "--user-data-dir=$PWD\testprofile" --virtual-time-budget=120000 --window-size=1440,1100 "--screenshot=$PWD\preview.png" --dump-dom $url 2> browser.log | Select-String '<title>' | ForEach-Object {$_.Line.Substring(0,[Math]::Min(200,$_.Line.Length))}
Get-Content browser.log -Tail 4
