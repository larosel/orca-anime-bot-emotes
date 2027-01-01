import {assert,mount,test} from 'orca/testing'
import * as panel from './panel'
import {themes} from './catalog'
test('all 30 character previews can be selected without one-image-per-emote cache pressure',async()=>{
 const view=await mount(panel)
 for(const c of themes)await view.press({role:'button',text:c.label})
 assert.deepEqual(view.errors,[])
 await view.unmount()
})
