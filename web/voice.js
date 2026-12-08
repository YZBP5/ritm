import {voiceRequest} from './sync.js';
let recording=false,processing=false,recorder,stream,chunks=[],stopTimer,player,objectUrl,playVersion=0;
let replyByVoice=false;
function state(active,working=false){recording=active;processing=working;window.dispatchEvent(new Event('rhythm-voice-state'));}
export const voiceLabel=()=>processing?'Распознаю…':recording?'Отправить запись':'Говорить';
export const voiceProcessing=()=>processing;
export function takeVoiceReply(){const value=replyByVoice;replyByVoice=false;return value;}
function releaseStream(){stream?.getTracks().forEach(t=>t.stop());stream=null;clearTimeout(stopTimer);}
export async function speak(text){
 stopSpeech();const version=playVersion;
 const result=await voiceRequest('speak',{text});if(version!==playVersion)return;
 if(window.RhythmNative?.playVoice){window.RhythmNative.playVoice(result.data);return;}
 const bytes=Uint8Array.from(atob(result.data),c=>c.charCodeAt(0));objectUrl=URL.createObjectURL(new Blob([bytes],{type:result.mimeType}));player=new Audio(objectUrl);player.onended=()=>stopSpeech();await player.play();
}
export function stopSpeech(){playVersion++;window.RhythmNative?.stopSpeech?.();if(player){player.pause();player=null;}if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}}
export async function voiceInput(onText,onError){
 if(processing)return;
 const receive=async(data,mimeType='audio/mp4')=>{state(false,true);try{const result=await voiceRequest('transcribe',{data,mimeType});replyByVoice=true;state(false,false);onText(result.text);}catch(error){state(false,false);onError(error.message);}};
 if(window.RhythmNative?.listen){window.nativeVoiceAudio=data=>receive(data);window.nativeVoiceError=text=>{state(false,false);onError(text);};window.nativeVoiceRecording=active=>state(active);window.RhythmNative.listen();return;}
 if(recording){recorder?.stop();return;}
 if(!navigator.mediaDevices?.getUserMedia||!globalThis.MediaRecorder)throw Error('Запись микрофона недоступна в этом браузере. Открой Android-приложение.');
 try{stopSpeech();stream=await navigator.mediaDevices.getUserMedia({audio:true});const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=()=>{releaseStream();state(false);onError('Не удалось записать микрофон');};recorder.onstop=()=>{releaseStream();const blob=new Blob(chunks,{type:recorder.mimeType});const reader=new FileReader();reader.onload=()=>receive(String(reader.result).split(',')[1],blob.type.split(';')[0]);reader.readAsDataURL(blob);};recorder.start();state(true);stopTimer=setTimeout(()=>{if(recorder?.state==='recording')recorder.stop();},60000);}catch(error){releaseStream();state(false);onError(error.name==='NotAllowedError'?'Разреши доступ к микрофону для записи.':error.message);}
}
