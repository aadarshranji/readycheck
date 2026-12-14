@echo off
REM ReadyCheck one-shot deploy. Double-click or run from this folder.
cd /d "%~dp0"
where forge >nul 2>nul || call npm install -g @forge/cli
call npm install
call forge whoami >nul 2>nul || call forge login
findstr /C:"REPLACE-WITH-forge-register" manifest.yml >nul && call forge register readycheck
call forge deploy -e development --non-interactive
echo.
echo Now installing on your Jira site. When asked, type your site, e.g. yourname.atlassian.net
call forge install -e development --product jira
pause
