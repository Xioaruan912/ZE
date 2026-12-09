var ReadingColumns = (() => {
  // Old tags used named branches. Keep those aliases so existing routes still load.
  const LEGACY_BRANCHES = {
    ZJI2ABHV:'01保密寻址', BJED65AU:'02访问控制', J74UBEJE:'03谓词匹配',
    L6AU695F:'04匿名凭证', '5BIMGTFI':'05盲签令牌', '4MSVVQJY':'06广播撤销',
    X6W3F7R7:'07高效签名', KMCWDIWI:'08可信通信', UR76MGUS:'09证据留存',
    S2HU58UX:'10系统溯源', K57JIGUF:'90证明工具', '2VEFCB7H':'91格密码'
  };
  const COLLECTION_KEY = /^[A-Z0-9]{8}$/;
  const COLLECTION_BRANCH = /^分类([A-Z0-9]{8})$/;
  const ORDER_TAG = /^阅读顺序-([^-]+)-(\d{2})-([^-]+)-(.+)$/;
  const POSITION_TAG = /^阅读定位-([^-]+)-(.+)$/;

  function branchFor(collectionKey) {
    if (!COLLECTION_KEY.test(collectionKey)) return '';
    return LEGACY_BRANCHES[collectionKey] ?? '分类' + collectionKey;
  }
  function role(code,n) {
    switch(code) {
      case '01': return n<=5?'公钥加密基础':n===6?'主动攻击与CCA安全':n<=10?'身份加密与层级委派':'格加密平行分支';
      case '02': return n===1?'秘密共享前置':n<=5?'ABE构造主线':n<=8?'策略与授权方平行扩展':'标准模型与完全安全证明';
      case '03': return n===1?'定义与安全目标总览':n<=3?'谓词与内积加密':n<=5?'双系统与谓词编码工具':'双方匹配加密平行分支';
      case '04': return n===1?'承诺与共享前置':n===2?'假名与隐私动机':[3,6,13].includes(n)?'群签名分支':[4,5,8,9,10,11].includes(n)?'匿名凭证的签名构件':n===7?'限次匿名认证':n===12?'属性资格证明（ABS）':n===14?'匿名凭证撤销':'非交互证明工具';
      case '05': return n===1?'签名代数前置':n===2?'经典盲签名起读':[3,7].includes(n)?'限次匿名认证与令牌':'新盲签名方案平行比较';
      case '06': return n<=3?'广播加密与解密资格撤销':'凭证撤销与成员证明';
      case '07': return n<=2?'经典签名基础':n<=5?'短签名与聚合':n<=8?'在线离线签名与陷门哈希':n===9?'标准模型身份签名':n===10?'无配对短签名':'格签名平行分支';
      case '08': return n<=2?'密钥交换与认证模型基础':n===3?'短认证串与VRF认证':n===4?'策略合规安全消息':'抗颠覆与可组合密钥交换';
      case '09': return n<=2?'量子删除与可认证否认':n===3?'量子多副本安全专题':n===4?'量子原语关系选读':n===5?'短效证明与签名':'隐写签名';
      case '10': return n===1?'AI代理安全地图':n===2?'语言模型内容溯源':n===3?'签名泄露分析':'侧信道与跨实现攻击';
      case '90': return n===1?'证明方法论总览':n<=3?'加密安全与规约':n<=5?'共享与承诺':n<=8?'零知识与证明工具':n<=11?'标准模型与双系统':n===12?'功能加密安全定义':n<=14?'可组合性与博弈专题':'按需查阅教材';
      case '91': return n<=4?'格几何与LWE背景':n===5?'LWE原始加密与规约':n===6?'格陷门及签名/IBE':n===7?'最坏情形复杂性':n===10?'短向量算法专题':'按需查阅资料';
      default: return '';
    }
  }
  function display(tags,collectionKey) {
    const branch=branchFor(collectionKey);
    if(!branch) return {order:'',position:''};
    const positionPrefix='阅读定位-'+branch+'-';
    const override=tags.map(tag=>typeof tag==='string'?tag:tag.tag).find(tag=>tag.startsWith(positionPrefix))?.slice(positionPrefix.length)||'';
    for(const tag of tags) {
      const m=ORDER_TAG.exec(typeof tag==='string'?tag:tag.tag);
      if (m && m[1] === branch) {
        const defaultRole = role(branch.slice(0, 2), Number(m[2]));
        const position = defaultRole ? m[3] + ' · ' + defaultRole : m[3] === '自定' ? '' : m[3];
        return {order:m[2], position:override || position};
      }
    }
    return {order:'',position:override};
  }
  const READ_TAG='阅读状态-已读';
  const LAYOUT_PREF='extensions.zotero.readingRouteColumns.layoutVersion';
  const SORT_PREF='extensions.zotero.readingRouteColumns.descendingDefault';
  const writes=new WeakMap();
  let keys=[], windows=new Map(), zotero=null, migrateLayout=false, migrateSort=false;
  function canMarkRead(item) {
    return !!item && !item.parentID && (item.isRegularItem?.() ||
      (item.isAttachment?.() && item.attachmentContentType==='application/pdf'));
  }
  function isRead(item) {
    return canMarkRead(item) && item.getTags().some(tag=>tag.tag===READ_TAG);
  }
  async function setRead(item,checked) {
    if(!canMarkRead(item)) throw new Error('只能标记论文或独立 PDF 的已读状态');
    const previous=writes.get(item) || Promise.resolve();
    const task=previous.catch(()=>{}).then(async()=>{
      const oldTag=item.getTags().find(tag=>tag.tag===READ_TAG);
      if(!!oldTag===checked) return;
      try {
        if(checked) item.addTag(READ_TAG,0);
        else item.removeTag(READ_TAG);
        await item.saveTx();
      } catch(error) {
        if(oldTag) item.addTag(READ_TAG,oldTag.type);
        else item.removeTag(READ_TAG);
        throw error;
      }
    });
    writes.set(item,task);
    try {await task;}
    finally {if(writes.get(item)===task) writes.delete(item);}
  }
  async function setOrder(item,collectionKey,input) {
    if(!canMarkRead(item)) throw new Error('只能为论文或独立 PDF 设置阅读顺序');
    const branch=branchFor(collectionKey);
    if(!branch) throw new Error('请选择一个分类');
    const raw=typeof input==='string'?input.trim():'invalid';
    if(raw && (!/^\d{1,2}$/.test(raw)||Number(raw)<1||Number(raw)>99)) throw new Error('阅读顺序请输入 01–99，留空可清除');
    const order=raw?raw.padStart(2,'0'):'';
    const previous=writes.get(item)||Promise.resolve();
    const task=previous.catch(()=>{}).then(async()=>{
      const old=item.getTags().map(tag=>({...tag,match:ORDER_TAG.exec(tag.tag)})).filter(tag=>tag.match?.[1]===branch);
      const first=old[0]?.match;
      const title=String(item.getField?.('title')||item.key||'文献').replace(/[\r\n]+/g,' ').trim().slice(0,80)||'文献';
      const next=order?'阅读顺序-'+branch+'-'+order+'-'+(first?first[3]:'自定')+'-'+(first?first[4]:title):'';
      if((!next&&!old.length)||(old.length===1&&old[0].tag===next)) return;
      try {
        for(const tag of old)item.removeTag(tag.tag);
        if(next)item.addTag(next,0);
        await item.saveTx();
      } catch(error) {
        if(next)item.removeTag(next);
        for(const tag of old)item.addTag(tag.tag,tag.type);
        throw error;
      }
    });
    writes.set(item,task);
    try {await task;}
    finally {if(writes.get(item)===task)writes.delete(item);}
  }
  async function setPosition(item,collectionKey,input) {
    if(!canMarkRead(item))throw new Error('只能为论文或独立 PDF 设置分支定位');
    const branch=branchFor(collectionKey);if(!branch)throw new Error('请选择一个分类');
    if(typeof input!=='string'||/[\x00-\x1f\x7f]/.test(input)||input.trim().length>120)throw new Error('分支定位应为不超过 120 字符的单行内容');
    const text=input.trim(),prefix='阅读定位-'+branch+'-';
    const previous=writes.get(item)||Promise.resolve();
    const task=previous.catch(()=>{}).then(async()=>{
      const old=item.getTags().filter(tag=>tag.tag.startsWith(prefix)),next=text?prefix+text:'';
      if((!next&&!old.length)||(old.length===1&&old[0].tag===next))return;
      try {
        for(const tag of old)item.removeTag(tag.tag);
        if(next)item.addTag(next,0);
        await item.saveTx();
      }catch(error){
        if(next)item.removeTag(next);
        for(const tag of old)item.addTag(tag.tag,tag.type);
        throw error;
      }
    });
    writes.set(item,task);try{await task;}finally{if(writes.get(item)===task)writes.delete(item);}
  }
  async function refreshWindows() {
    for(const win of windows.keys()) {
      try {if(!win.closed) await win.ZoteroPane?.itemsView?.refreshAndMaintainSelection();}
      catch(error) {zotero.logError(error);}
    }
  }
  function appendCellControl(span,control,isFirst,doc) {
    if(isFirst){
      const content=doc.createElement('span');content.className='cell-text';
      Object.assign(content.style,{display:'flex',alignItems:'center',justifyContent:'center',flex:'1 1 auto',minWidth:'0'});
      content.appendChild(control);span.appendChild(content);
    }else span.appendChild(control);
    return span;
  }
  function renderReadCell(index,data,column,isFirst,doc) {
    const span=doc.createElement('span');
    span.className='cell '+(column.className || '');
    const item=doc.defaultView.ZoteroPane?.itemsView?.getRow(index)?.ref;
    if(!canMarkRead(item)) return span;
    span.style.display='flex';
    span.style.alignItems='center';
    span.style.justifyContent='center';
    const checkbox=doc.createElementNS('http://www.w3.org/1999/xhtml','input');
    checkbox.type='checkbox';
    checkbox.checked=isRead(item);
    checkbox.setAttribute('aria-label','已读');
    const updateTitle=()=>{checkbox.title=checkbox.checked?'已读，点击取消':'标为已读';};
    updateTitle();
    for(const type of ['mousedown','mouseup','click','dblclick']) {
      checkbox.addEventListener(type,event=>event.stopPropagation());
    }
    checkbox.addEventListener('keydown',event=>{
      if(event.key===' ' || event.key==='Enter') event.stopPropagation();
    });
    checkbox.addEventListener('change',async event=>{
      event.stopPropagation();
      const checked=checkbox.checked;
      checkbox.disabled=true;
      try {
        await setRead(item,checked);
        await refreshWindows();
      } catch(error) {
        zotero.logError(error);
        await refreshWindows();
        doc.defaultView.alert('已读状态未保存，请重试。\n'+String(error.message || error));
      } finally {
        checkbox.checked=isRead(item);
        checkbox.disabled=false;
        updateTitle();
      }
    });
    return appendCellControl(span,checkbox,isFirst,doc);
  }
  function selected(win) {
    try {
      const pane = win.ZoteroPane;
      if (typeof pane.getSelectedCollections === 'function') {
        const collections = pane.getSelectedCollections();
        return collections.length === 1 ? collections[0].key : '';
      }
      return pane.getSelectedCollection()?.key || '';
    } catch { return ''; }
  }
  function routes(item) {
    if(!canMarkRead(item))return [];
    const tags=item.getTags();
    const matches = new Set();
    for (const {tag} of tags) {
      const branch = (ORDER_TAG.exec(tag) || POSITION_TAG.exec(tag))?.[1];
      if (branch) matches.add(branch);
    }
    const collectionKeys = new Set(Object.keys(LEGACY_BRANCHES).filter(key => matches.has(LEGACY_BRANCHES[key])));
    for (const branch of matches) {
      const key = COLLECTION_BRANCH.exec(branch)?.[1];
      if (key) collectionKeys.add(key);
    }
    return Array.from(collectionKeys, collectionKey => ({
      collectionKey, branch:branchFor(collectionKey), ...display(tags,collectionKey)
    })).filter(row=>row.order||row.position);
  }
  function routeCollection(item,key) {
    const collection=zotero.Collections?.getByLibraryAndKey(item.libraryID,key);
    if(!collection||collection.deleted||collection.libraryID!==item.libraryID||!item.getCollections?.().includes(collection.id))return null;
    return collection;
  }
  async function jumpRoute(item,key,win) {
    const state=windows.get(win);
    if(item.deleted)throw Error('原文献已不可用');
    if(!routes(item).some(row=>row.collectionKey===key))throw Error('该文献没有此阅读路线');
    const collection=routeCollection(item,key);
    if(!collection)throw Error('目标分类不可用，或文献已不在该分类');
    const pane=win.ZoteroPane;
    if(!pane?.collectionsView||!pane.itemsView)throw Error('文献列表尚未就绪');
    if(await pane.collectionsView.selectCollection(collection.id)===false)throw Error('无法打开目标分类');
    const view=pane.itemsView;await view.waitForLoad?.();
    if(win.closed||state?.disposed||view!==pane.itemsView||selected(win)!==key)throw Error('当前分类已变化，请重新跳转');
    const count=await view.selectItem(item.id);
    if(count===false||count===0)throw Error('文献可能被当前筛选隐藏，请清除筛选后重试');
    win.Zotero_Tabs?.select('zotero-pane');
  }
  function showRoutes(item,win,anchor) {
    const doc=win.document,state=windows.get(win);if(!state||!doc?.createXULElement)return;
    state.routePopup?.hidePopup();state.routePopup?.remove();
    const menu=doc.createXULElement('menupopup');state.routePopup=menu;
    for(const row of routes(item)) {
      const collection=routeCollection(item,row.collectionKey),current=selected(win)===row.collectionKey,node=doc.createXULElement('menuitem');
      node.setAttribute('label',(current?'当前 · ':'')+(collection?.name||row.branch)+' · '+(row.order||'未编号')+' · '+row.position);
      if(current||!collection)node.setAttribute('disabled','true');
      node.addEventListener('command',async()=>{try{await jumpRoute(item,row.collectionKey,win);}catch(error){zotero.logError(error);win.alert?.('路线跳转失败。\n'+String(error.message||error));}});menu.appendChild(node);
    }
    menu.addEventListener('popuphidden',()=>{menu.remove();if(state.routePopup===menu)state.routePopup=null;});
    (doc.getElementById('mainPopupSet')||doc.documentElement).appendChild(menu);menu.openPopup(anchor,'after_start',0,0,false,false);
  }
  function updateEditButton(win,state) {
    if(!state.button)return;
    state.button.textContent=state.editing?'完成编辑':'编辑';
    state.button.setAttribute('aria-pressed',String(state.editing));
    const hasCollection = Boolean(branchFor(selected(win)));
    state.button.disabled=state.toggling||state.busy||!hasCollection;
    state.button.title=hasCollection?'统一编辑阅读顺序与分支定位；Enter 或失焦保存，Esc 取消当前输入':'请选择一个文献分类';
  }
  async function flushEditor(state) {
    await state.activeEditor?.save();
    await Promise.all([...state.pending]);
  }
  function ensureEditButton(win,state) {
    if(state.button&&state.button.isConnected!==false)return;
    const doc=win.document,toolbar=doc?.getElementById?.('zotero-items-toolbar');
    if(!toolbar||!doc.createElementNS)return;
    const button=doc.createElementNS('http://www.w3.org/1999/xhtml','button');
    button.id='ze-reader-edit-routes';button.type='button';button.setAttribute('aria-label','统一编辑阅读顺序与分支定位');
    Object.assign(button.style,{font:'inherit',color:'inherit',background:'transparent',border:'1px solid GrayText',borderRadius:'4px',padding:'3px 8px',margin:'0 6px',whiteSpace:'nowrap',cursor:'pointer'});
    const toggle=async()=>{
      if(state.disposed||state.toggling||state.busy||!branchFor(selected(win)))return;
      state.toggling=true;updateEditButton(win,state);
      try {
        await flushEditor(state);if(state.disposed)return;
        state.editing=!state.editing;state.activeEditor=null;
        await win.ZoteroPane?.itemsView?.refreshAndMaintainSelection();
      }catch(error){zotero.logError(error);state.last=null;}
      finally{state.toggling=false;updateEditButton(win,state);}
    };
    button.addEventListener('click',toggle);state.button=button;state.toggle=toggle;
    const before=doc.getElementById('zotero-tb-search-spinner')||doc.getElementById('zotero-tb-search');
    if(before?.parentNode===toolbar)toolbar.insertBefore(button,before);else toolbar.appendChild(button);
    updateEditButton(win,state);
  }
  function renderRouteCell(name,index,data,column,isFirst,doc) {
    const span=doc.createElement('span');span.className='cell '+(column.className||'');
    const win=doc.defaultView,item=win.ZoteroPane?.itemsView?.getRow(index)?.ref,collectionKey=selected(win),state=windows.get(win);
    if(!canMarkRead(item)||!branchFor(collectionKey)){span.textContent=item?value(item,win)[name]:data;return span;}
    Object.assign(span.style,{display:'flex',alignItems:'center'});
    const isOrder=name==='order',label=isOrder?'阅读顺序':'分支定位';
    const editor=doc.createElement('span'),text=doc.createElement('span');
    editor.className='route-editor';text.className='route-value';
    Object.assign(editor.style,{display:'flex',alignItems:'center',width:'100%',minWidth:'0',gap:'4px'});
    Object.assign(text.style,{flex:'1 1 auto',minWidth:'0',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',textAlign:isOrder?'center':'left'});
    const input=doc.createElementNS('http://www.w3.org/1999/xhtml','input');
    let composing=false,saving=null;
    input.type='text';input.maxLength=isOrder?2:120;input.size=isOrder?2:20;input.placeholder=isOrder?'—':'填写定位';if(isOrder)input.setAttribute('inputmode','numeric');input.setAttribute('aria-label',label);
    input.title=isOrder?'输入 01–99；Enter 或离开输入框保存，Esc 取消，留空清除':'输入自己的定位；Enter 或离开输入框保存，Esc 取消；留空时显示路线标签对应的默认定位（如有）';
    Object.assign(input.style,{width:'100%',minWidth:'0',boxSizing:'border-box',font:'inherit',color:'inherit',background:'transparent',border:'1px solid GrayText',borderRadius:'3px',textAlign:isOrder?'center':'left'});
    const restore=()=>{input.value=display(item.getTags(),collectionKey)[name];text.textContent=input.value||'—';text.title=input.value;};
    const finish=()=>{composing=false;restore();input.readOnly=!state?.editing||state.disposed;input.hidden=input.readOnly;text.hidden=!input.readOnly;};finish();
    const save=()=>{
      if(saving)return saving;
      if(!state?.editing||state.disposed||input.disabled||input.value===display(item.getTags(),collectionKey)[name])return Promise.resolve();
      const draft=input.value;input.disabled=true;
      saving=(async()=>{
        try {await (isOrder?setOrder:setPosition)(item,collectionKey,draft);await refreshWindows();}
        catch(error){zotero.logError(error);win.alert(label+'未保存。\n'+String(error.message||error));}
        finally {input.disabled=false;finish();}
      })();
      const task=saving;state.pending.add(task);
      const cleanup=()=>{state.pending.delete(task);saving=null;};void task.then(cleanup,cleanup);return task;
    };
    const editorState={save};
    if(!isOrder&&routes(item).length>1){
      text.setAttribute('role','button');text.setAttribute('aria-haspopup','menu');text.tabIndex=0;text.style.cursor='pointer';text.title+=' · 点击查看其他路线';
      text.addEventListener('click',event=>{event.stopPropagation();showRoutes(item,win,text);});
      text.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();showRoutes(item,win,text);}});
    }
    input.addEventListener('focus',()=>{if(state?.editing&&!state.disposed)state.activeEditor=editorState;});
    // VirtualizedTable focuses the row on mouseup as well as mousedown.
    for(const type of ['mousedown','mouseup','click','dblclick'])input.addEventListener(type,event=>event.stopPropagation());
    input.addEventListener('compositionstart',()=>{composing=true;});input.addEventListener('compositionend',()=>{composing=false;});
    input.addEventListener('keydown',async event=>{
      event.stopPropagation();
      if(composing||event.isComposing||event.keyCode===229)return;
      if(event.key==='Enter'){event.preventDefault();await save();}
      else if(event.key==='Escape'){event.preventDefault();finish();input.blur?.();}
    });
    editor.appendChild(text);editor.appendChild(input);
    input.addEventListener('blur',()=>{const task=save();if(state?.activeEditor===editorState)state.activeEditor=null;return task;});return appendCellControl(span,editor,isFirst,doc);
  }
  function value(item,win) {
    if(!item || item.parentID) return {order:'',position:'',read:''};
    return {...display(item.getTags(),selected(win)),read:canMarkRead(item)?(isRead(item)?'1':'0'):''};
  }
  async function setupWindow(win) {
    if(windows.has(win)) return;
    const state={last:null,busy:false,timer:null,configured:false,editing:false,toggling:false,disposed:false,button:null,toggle:null,activeEditor:null,pending:new Set()};
    windows.set(win,state);
    const refresh=async()=>{
      if(win.closed) {releaseWindow(win);return;}
      ensureEditButton(win,state);updateEditButton(win,state);
      const collection=selected(win), view=win.ZoteroPane?.itemsView;
      if(state.busy || state.toggling || !view || collection===state.last) return;
      state.busy=true;
      try {
        await flushEditor(state);state.editing=false;state.activeEditor=null;updateEditButton(win,state);
        await view.refreshAndMaintainSelection();
        if(!state.configured) {
          if(migrateLayout) {
            for(const key of keys) {
              const cols=view._getColumns(),i=cols.findIndex(c=>c.dataKey===key);
              const hidden=key!==keys[0];
              if(i<0) throw new Error('等待已读列初始化');
              if(!!cols[i].hidden!==hidden) view.tree._columns.toggleHidden(i);
            }
            const i=view._getColumns().findIndex(c=>c.dataKey===keys[0]);
            view.tree._columns.setOrder(i,0);
            if(keys.slice(1).includes(view.getSortField())) {
              const title=view._getColumns().findIndex(c=>c.dataKey==='title');
              if(title>=0) view.toggleSort(title);
            }
            zotero.Prefs.set(LAYOUT_PREF,2,true);
            migrateLayout=false;
          }
          state.configured=true;
        }
        if(migrateSort&&view._getColumns){
          const i=view._getColumns().findIndex(c=>c.dataKey===keys[1]);
          if(i>=0){
            if(view.getSortField()===keys[1]&&view.getSortDirection()===1)view.toggleSort(i);
            zotero.Prefs.set(SORT_PREF,true,true);migrateSort=false;
          }
        }
        state.last=collection;
      } catch(e) {zotero.logError(e);} finally {state.busy=false;updateEditButton(win,state);}
    };
    state.timer=win.setInterval(()=>refresh(),400);
    await refresh();
  }
  async function start(Zotero,pluginID='reading-route-columns@local.example') {
    zotero=Zotero;
    if(keys.length) return keys;
    migrateLayout=Zotero.Prefs.get(LAYOUT_PREF,true)!==2;
    migrateSort=Zotero.Prefs.get(SORT_PREF,true)!==true;
    for(const [name,label,width] of [['read','已读','60'],['order','阅读顺序','84'],['position','分支定位','240']]) {
      const key=await Zotero.ItemTreeManager.registerColumn({
        dataKey:name,label,pluginID,width,minWidth:60,enabledTreeIDs:['main'],sortReverse:name==='order',
        zoteroPersist:['width','hidden','sortDirection'],
        dataProvider:item=>value(item,Zotero.getMainWindow())[name],
        renderCell:name==='read'?renderReadCell:(...args)=>renderRouteCell(name,...args)
      });
      if(!key) throw new Error('Could not register '+label);
      keys.push(key);
    }
    for(const win of Zotero.getMainWindows()) await setupWindow(win);
    return keys;
  }
  function releaseWindow(win) {
    const state=windows.get(win);
    if(state) {
      state.disposed=true;state.editing=false;state.activeEditor=null;
      state.routePopup?.hidePopup();state.routePopup?.remove();
      try{win.clearInterval(state.timer);state.button?.removeEventListener('click',state.toggle);state.button?.remove();}catch{}
      windows.delete(win);
    }
  }
  async function stop() {
    for(const win of windows.keys())releaseWindow(win);
    for(const key of keys) await zotero.ItemTreeManager.unregisterColumn(key);
    keys=[];
  }
  return {display,isRead,setRead,setOrder,setPosition,routes,jumpRoute,start,stop,setupWindow,releaseWindow};
})();
