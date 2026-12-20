import {fetchStories} from './app/news.ts'
for(const category of ['World','Technology','Gaming']){
try{
 const stories=await fetchStories(category)
 const n=stories.filter(s=>s.title&&s.link&&s.category===category).length
 console.log("NEWS_TEST",category,n,"articles",stories.filter(s=>s.image).length,"images",stories.filter(s=>s.description).length,"descriptions")
 if(!n)process.exitCode=1
}catch(e){console.log("NEWS_TEST",category,/^\d{3}$/.test(e.message)?e.message:"unavailable");process.exitCode=1}
}
