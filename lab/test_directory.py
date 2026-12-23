from directory import Directory

def run():
    d=Directory()
    source=dict(tenant='test',users={'1':False,'2':True},groups={'3':True},pairs=[('3','1')],skipped=0)
    first=d.snapshot(source)
    assert not first['comparable']
    source['pairs']=[('3','2')]
    second=d.snapshot(source)
    assert second['added']==second['pairs'] and second['removed']==first['pairs']
    assert d.snapshot(source)['added']==[]
    source['skipped']=1
    assert not d.snapshot(source)['comparable']
    source['tenant']='other'
    try:
        d.snapshot(source)
    except RuntimeError:
        pass
    else:
        raise AssertionError
    for auth in ('','bad'):
        try:
            d.handle('refresh',{},auth)
        except PermissionError:
            continue
        raise AssertionError
    print('Simulation OK')
if __name__=='__main__':
    run()
