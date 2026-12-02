import {bindLanguage, needsLanguageChoice, promptLanguage} from './language.mjs';
bindLanguage();
const choosingLanguage = needsLanguageChoice() && promptLanguage();
if (!choosingLanguage) document.documentElement.dataset.languageReady = 'true';
