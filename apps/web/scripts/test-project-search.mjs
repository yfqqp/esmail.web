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
