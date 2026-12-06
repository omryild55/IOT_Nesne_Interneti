@echo off
chcp 65001 >nul
title IoT Afet Erken Uyari - Canli 3D Simulasyon

set "PORT=8080"
set "WEB_DIR=%~dp0canli-sunucu"

echo ========================================================
echo   IoT Afet Erken Uyari - Canli 3D Simulasyon Baslatiliyor
echo   Adres: http://localhost:%PORT%
echo   Kapatmak icin bu pencereyi kapatabilirsiniz (Ctrl+C)
echo ========================================================
echo.

if not exist "%WEB_DIR%\index.html" (
    echo [HATA] "%WEB_DIR%\index.html" bulunamadi!
    pause
    exit /b 1
)

:: 1 saniye sonra tarayiciyi otomatik ac
start "" cmd /c "timeout /t 1 /nobreak >nul & start http://localhost:%PORT%"

:: Once Python ile baslatmayi dene (aninda acilir)
where python >nul 2>&1
if %errorlevel%==0 (
    python -m http.server %PORT% --directory "%WEB_DIR%"
    goto :eof
)

:: Python yoksa Node.js yerlesik HTTP sunucusu ile baslat
where node >nul 2>&1
if %errorlevel%==0 (
    node -e "const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[1];const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};http.createServer((req,res)=>{const u=(req.url||'/').split('?')[0];const f=path.join(root,u==='/'?'index.html':u);if(fs.existsSync(f)&&fs.statSync(f).isFile()){res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}else{res.writeHead(404);res.end('Not Found');}}).listen(Number(process.argv[2]),'127.0.0.1',()=>console.log('Sunucu acik: http://localhost:'+process.argv[2]));" "%WEB_DIR%" %PORT%
    goto :eof
)

echo [HATA] Python veya Node.js bulunamadi.
pause
