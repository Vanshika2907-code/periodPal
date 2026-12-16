import * as service from '../services/cloudPeriodPalService.mjs'
import { listUserNotes, readUserData, saveUserNote } from '../supabaseRepository.mjs'
import { answerPeriodQuestion } from '../services/aiService.mjs'

const success=(res,data,status=200)=>res.status(status).json({success:true,data})
const names={cycles:'cycles',logs:'logs',dailyLogs:'logs','daily-logs':'logs','student-checkins':'logs',wellness:'wellness',wellnessCheckins:'wellness','wellness-checkins':'wellness',pcos:'pcos',pcosEntries:'pcos','pcos-entries':'pcos',studentEvents:'studentEvents','student-events':'studentEvents',savedMeals:'savedMeals','saved-meals':'savedMeals'}
export const cloudController={
  data:async(req,res)=>res.json({data:await service.data(req.supabase,req.user.id),initialized:true}),
  replace:async(req,res)=>success(res,await service.validateAndSaveData(req.supabase,req.user.id,req.body?.data)),
  profile:async(req,res)=>success(res,(await service.data(req.supabase,req.user.id)).profile),
  updateProfile:async(req,res)=>success(res,await service.updateProfile(req.supabase,req.user.id,req.body?.profile??req.body)),
  preferences:async(req,res)=>success(res,(await service.data(req.supabase,req.user.id)).nutritionPreferences),
  updatePreferences:async(req,res)=>success(res,await service.updatePreferences(req.supabase,req.user.id,req.body?.preferences??req.body)),
  settings:async(req,res)=>success(res,await service.settings(req.supabase,req.user.id)),
  updateSettings:async(req,res)=>success(res,await service.updateSettings(req.supabase,req.user.id,req.body?.settings??req.body)),
  dashboard:async(req,res)=>success(res,await service.dashboard(req.supabase,req.user.id)),
  recommendations:async(req,res)=>success(res,await service.recommendations(req.supabase,req.user.id)),
  assessments:async(req,res)=>success(res,await service.assessments(req.supabase,req.user.id)),
  assessment:async(req,res)=>success(res,(await service.data(req.supabase,req.user.id)).pcosResult),
  saveAssessment:async(req,res)=>success(res,await service.saveAssessment(req.supabase,req.user.id,req.body?.assessment??req.body),201),
  deleteAssessment:async(req,res)=>await service.deleteAssessment(req.supabase,req.user.id,req.params.id)?success(res,{deleted:true,id:req.params.id}):res.status(404).json({success:false,error:'Assessment not found.'}),
  list:async(req,res)=>success(res,await service.list(req.supabase,req.user.id,names[req.params.collection],req.query)),
  create:async(req,res)=>{const collection=names[req.params.collection],record=service.validateRecord(collection,req.body?.record??req.body);if((await service.list(req.supabase,req.user.id,collection,{limit:1000})).some((row)=>row.id===record.id))return res.status(409).json({success:false,error:'Record already exists.'});return success(res,await service.save(req.supabase,req.user.id,collection,record),201)},
  get:async(req,res)=>{const record=(await service.list(req.supabase,req.user.id,names[req.params.collection],{limit:1000})).find((row)=>row.id===req.params.id);return record?success(res,record):res.status(404).json({success:false,error:'Record not found.'})},
  update:async(req,res)=>{const collection=names[req.params.collection],current=(await service.list(req.supabase,req.user.id,collection,{limit:1000})).find((row)=>row.id===req.params.id);if(!current)return res.status(404).json({success:false,error:'Record not found.'});const record=service.validateRecord(collection,{...current,...(req.body?.record??req.body)},req.params.id);return success(res,await service.save(req.supabase,req.user.id,collection,record))},
  remove:async(req,res)=>await service.remove(req.supabase,req.user.id,names[req.params.collection],req.params.id)?success(res,{deleted:true,id:req.params.id}):res.status(404).json({success:false,error:'Record not found.'}),
  notes:async(req,res)=>success(res,await listUserNotes(req.supabase,req.user.id)),
  createNote:async(req,res)=>success(res,await service.createNote(req.supabase,req.user.id,service.validateNote(req.body)),201),
  updateNote:async(req,res)=>success(res,await service.updateNote(req.supabase,req.user.id,service.validateNote(req.body,req.params.id))),
  deleteNote:async(req,res)=>await service.deleteNote(req.supabase,req.user.id,req.params.id)?success(res,{deleted:true,id:req.params.id}):res.status(404).json({success:false,error:'Note not found.'}),
  export:async(req,res)=>res.json({success:true,exportedAt:new Date().toISOString(),data:{...(await service.data(req.supabase,req.user.id)),notes:await listUserNotes(req.supabase,req.user.id),pcosAssessments:await service.assessments(req.supabase,req.user.id)}}),
  backup:async(req,res)=>res.json({success:true,createdAt:new Date().toISOString(),backup:{version:1,userId:req.user.id,data:{...(await readUserData(req.supabase,req.user.id)),notes:await listUserNotes(req.supabase,req.user.id),pcosAssessments:await service.assessments(req.supabase,req.user.id)}}}),
  restore:async(req,res)=>{
    const backup=req.body?.backup??req.body,data=backup?.data
    const restored=await service.validateAndSaveData(req.supabase,req.user.id,data)
    for(const note of Array.isArray(data.notes)?data.notes:[])await saveUserNote(req.supabase,req.user.id,service.validateNote(note))
    for(const assessment of Array.isArray(data.pcosAssessments)?data.pcosAssessments:[])await service.saveAssessment(req.supabase,req.user.id,assessment)
    return success(res,{restored:true,data:restored})
  },
  clear:async(req,res)=>success(res,{deleted:true,data:await service.clear(req.supabase,req.user.id)}),
  ask:async(req,res)=>res.json({success:true,...await answerPeriodQuestion(req.body?.question,req.body?.includeCycleContext===true,()=>readUserData(req.supabase,req.user.id),req.body?.conversationHistory)}),
}
