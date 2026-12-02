import {bindLanguage, needsLanguageChoice, promptLanguage} from './language.mjs';
bindLanguage();
if (needsLanguageChoice()) promptLanguage();
