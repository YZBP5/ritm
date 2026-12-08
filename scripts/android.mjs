import './build.mjs';
import {spawnSync} from 'node:child_process';
import {mkdir,copyFile} from 'node:fs/promises';
const r=spawnSync('cmd.exe',['/c','gradlew.bat','assembleDebug','--offline','--no-problems-report'],{cwd:'android',stdio:'inherit'});
if(r.status!==0)process.exit(r.status || 1);
await mkdir('releases',{recursive:true});
await copyFile('android/app/build/outputs/apk/debug/app-debug.apk','releases/rhythm-0.9.3.apk');
console.log('APK: releases/rhythm-0.9.3.apk');
