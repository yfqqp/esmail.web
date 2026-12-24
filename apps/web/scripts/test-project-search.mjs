import assert from "node:assert/strict";
import test from "node:test";
import {filterProjects,normalizeProjectSearch} from "../lib/project-search.mjs";
const projects=[
{number:"01",name:"Smart Tank",category:"Embedded systems · Arduino",summary:"Automatic water refilling",challenge:"Manual monitoring",approach:"Arduino and level sensors",outcome:"A learning prototype",tags:["Arduino","Sensors","Automation"]},
{number:"02",name:"Smart Farm",category:"Robotics · Sensing",summary:"Protecting crops from birds",challenge:"Detect nearby movement",approach:"Distance sensor and water sprayer",outcome:"A sensing experiment",tags:["Distance sensor","Mechanics"]},
{number:"03",name:"Safe Home",category:"Smart systems · Home automation",summary:"Monitoring unusual home conditions",challenge:"Combine different signals",approach:"Sensors and alerts",outcome:"An educational concept",tags:["IoT","Automation"]}
];
test("normalizes multilingual text, diacritics and Arabic letter variants",()=>{
 assert.equal(normalizeProjectSearch("  ÉLECTRONIQUE  "),"electronique");
 assert.equal(normalizeProjectSearch("إِلكترونيات"),"الكترونيات");
 assert.equal(normalizeProjectSearch("آليّ"),"الي");
 assert.equal(normalizeProjectSearch("Ёлка"),"елка");
});
test("matches every query token across project names, descriptions and tags",()=>{
 assert.deepEqual(filterProjects(projects,{query:"Arduino sensors"}).map(x=>x.number),["01"]);
 assert.deepEqual(filterProjects(projects,{query:"automatic refilling"}).map(x=>x.number),["01"]);
 assert.deepEqual(filterProjects(projects,{query:"water birds"}).map(x=>x.number),["02"]);
 assert.deepEqual(filterProjects(projects,{query:"unknown phrase"}),[]);
});
test("combines category and query without mutating source records",()=>{
 assert.deepEqual(filterProjects(projects,{query:"automation",category:"Smart systems · Home automation"}).map(x=>x.number),["03"]);
 assert.equal(projects.length,3);
 assert.deepEqual(filterProjects(projects,{category:"missing"}),[]);
});
test("empty, whitespace and invalid options fail safely",()=>{
 assert.deepEqual(filterProjects(projects,{query:"   "}),projects);
 assert.throws(()=>filterProjects(null),TypeError);
 assert.throws(()=>filterProjects(projects,null),TypeError);
 assert.equal(normalizeProjectSearch(null),"");
});


import {parseProjectSearchState,serializeProjectSearchState} from "../lib/project-search.mjs";

test("project search state restores valid localized filters and rejects unknown categories",()=>{
 assert.deepEqual(parseProjectSearchState("?q=robotics&category=Robotics+%C2%B7+Sensing",["Robotics · Sensing"]),{
  query:"robotics",category:"Robotics · Sensing"
 });
 assert.deepEqual(parseProjectSearchState("?q=arduino&category=not-a-category",["Robotics · Sensing"]),{
  query:"arduino",category:"all"
 });
 assert.deepEqual(parseProjectSearchState("?q=%20%20%20",["Robotics · Sensing"]),{query:"",category:"all"});
 assert.deepEqual(parseProjectSearchState("q=robotics",["Robotics · Sensing"]),{query:"robotics",category:"all"});
});

test("project search URL serialization preserves unrelated parameters and removes defaults",()=>{
 assert.equal(
  serializeProjectSearchState("robotics","Robotics · Sensing","?utm_source=portfolio&page=2"),
  "?utm_source=portfolio&page=2&q=robotics&category=Robotics+%C2%B7+Sensing"
 );
 assert.equal(serializeProjectSearchState("  ","all","?utm_source=portfolio&q=old&category=old"),"?utm_source=portfolio");
 assert.equal(serializeProjectSearchState("электроника","all"),"?q=%D1%8D%D0%BB%D0%B5%D0%BA%D1%82%D1%80%D0%BE%D0%BD%D0%B8%D0%BA%D0%B0");
});

test("project search URL state bounds untrusted query length",()=>{
 const longQuery="x".repeat(500);
 assert.equal(parseProjectSearchState("?q="+longQuery).query.length,120);
 assert.equal(serializeProjectSearchState(longQuery).length,123);
});
