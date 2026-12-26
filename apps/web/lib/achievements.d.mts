export type AchievementLocale="ar"|"en"|"ru";
export interface AchievementTranslation{title:string;award:string;date:string;summary:string;context:string;facts:readonly string[];}
export interface Achievement{slug:string;year:number;translations:Record<AchievementLocale,AchievementTranslation>;}
export const achievementLocales:readonly AchievementLocale[];export const achievements:readonly Achievement[];export const achievementSlugs:readonly string[];export function getAchievement(slug:string):Achievement|undefined;
