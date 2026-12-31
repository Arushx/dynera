// The small voice that reads IPA someone has just typed. It's a build of eSpeak called meSpeak, under the GNU GPL.
import me from "mespeak";import conf from "mespeak/src/mespeak_config.json";import us from "mespeak/voices/en/en-us.json";
me.loadConfig(conf);me.loadVoice(us);
export const speak=text=>{const r=me.speak(text,{rawdata:"ArrayBuffer",voice:"en/en-us",speed:135,pitch:45,variant:"f2"});if(!r)throw Error("no sound");return r};
