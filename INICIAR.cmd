@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
if not exist "%~dp0scripts\server.mjs" (
  echo O projeto precisa ser extraido antes de iniciar.
  echo No arquivo ZIP, clique com o botao direito e escolha Extrair Tudo.
  echo Depois abra INICIAR.cmd dentro da pasta extraida.
  echo Para explorar sem servidor, gere e abra dist\Corda Livre.html.
  pause
  exit /b 1
)
where node >nul 2>nul
if errorlevel 1 (
  echo Para iniciar, instale Node.js 20 ou superior de https://nodejs.org/
  echo Depois abra este arquivo novamente. Nenhum npm install e necessario.
  pause
  exit /b 1
)
node "%~dp0scripts\build.mjs"
if errorlevel 1 (
  echo Nao foi possivel gerar o aplicativo. Confira os arquivos da pasta src.
  pause
  exit /b 1
)
node "%~dp0scripts\server.mjs" %*
if errorlevel 1 pause
