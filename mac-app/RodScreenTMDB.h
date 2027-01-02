// Local, read-only TMDB gateway for the RodScreen WebView.
#import <Foundation/Foundation.h>

static NSString *RSReadTMDBToken(void) {
    NSTask *task = [NSTask new];
    task.executableURL = [NSURL fileURLWithPath:@"/usr/bin/security"];
    task.arguments = @[@"find-generic-password",@"-s",@"RodScreen-TMDB-Read-Token",@"-a",@"rodscreen",@"-w"];
    NSPipe *out = [NSPipe pipe];
    task.standardOutput = out;
    task.standardError = [NSFileHandle fileHandleWithNullDevice];
    NSError *error = nil;
    if (![task launchAndReturnError:&error]) return nil;
    NSData *data = [out.fileHandleForReading readDataToEndOfFile];
    [task waitUntilExit];
    if (task.terminationStatus != 0) return nil;
    NSString *token = [[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding]
        stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
    return [token hasPrefix:@"eyJ"] ? token : nil;
}
static NSString *RSImage(id path, BOOL backdrop) {
    if (![path isKindOfClass:NSString.class] || ![path hasPrefix:@"/"] ||
        [path rangeOfString:@"^/[A-Za-z0-9_.-]+$" options:NSRegularExpressionSearch].location == NSNotFound) return nil;
    NSURLComponents *url = [NSURLComponents componentsWithString:@"https://wsrv.nl/"];
    NSString *source = [NSString stringWithFormat:@"https://image.tmdb.org/t/p/%@%@",backdrop?@"w1280":@"w342",path];
    url.queryItems = @[[NSURLQueryItem queryItemWithName:@"url" value:source],
        [NSURLQueryItem queryItemWithName:@"w" value:backdrop?@"1280":@"300"],
        [NSURLQueryItem queryItemWithName:@"output" value:@"webp"],
        [NSURLQueryItem queryItemWithName:@"q" value:@"74"]];
    return url.URL.absoluteString;
}
static NSDictionary *RSNormalize(NSDictionary *item, NSString *type) {
    static NSDictionary *genres;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        genres=@{@12:@"Adventure",@14:@"Fantasy",@16:@"Animation",@18:@"Drama",@27:@"Horror",@35:@"Comedy",
          @36:@"History",@37:@"Western",@53:@"Thriller",@80:@"Crime",@99:@"Documentary",@10402:@"Music",
          @10749:@"Romance",@10751:@"Family",@10752:@"War",@878:@"Science Fiction",@9648:@"Mystery",
          @10759:@"Action & Adventure",@10762:@"Kids",@10763:@"News",@10764:@"Reality",
          @10765:@"Sci-Fi & Fantasy",@10766:@"Soap",@10767:@"Talk",@10768:@"War & Politics",@28:@"Action"};
    });
    NSMutableDictionary *out=[NSMutableDictionary dictionary];
    if(item[@"id"])out[@"moviedb_id"]=item[@"id"];
    out[@"type"]=[type isEqual:@"tv"]?@"series":@"movie";
    out[@"name"]=item[@"title"]?:item[@"name"]?:@"Untitled";
    out[@"description"]=item[@"overview"]?:@"";
    NSString *date=item[@"release_date"]?:item[@"first_air_date"];
    if([date isKindOfClass:NSString.class]){
        out[@"releaseDate"]=date;
        out[@"year"]=date.length>=4?[date substringToIndex:4]:@"";
    }
    for(NSString *field in @[@"status",@"vote_count"]){
        if(item[field] && item[field]!=NSNull.null)out[[field isEqual:@"status"]?@"releaseStatus":@"voteCount"]=item[field];
    }
    if([item[@"vote_average"] doubleValue]>0){
        out[@"imdbRating"]=[NSString stringWithFormat:@"%.1f",[item[@"vote_average"] doubleValue]];
        out[@"ratingSource"]=@"TMDB";
    }
    NSString *poster=RSImage(item[@"poster_path"],NO),*background=RSImage(item[@"backdrop_path"],YES);
    if(poster)out[@"poster"]=poster;
    if(background)out[@"background"]=background;
    NSMutableArray *names=[NSMutableArray array];
    for(id g in item[@"genres"]?:item[@"genre_ids"]?:@[]){
        NSString *name=[g isKindOfClass:NSDictionary.class]?g[@"name"]:genres[g];
        if(name)[names addObject:name];
    }
    out[@"genre"]=names;
    if([item[@"runtime"] integerValue]>0)out[@"runtime"]=[NSString stringWithFormat:@"%@ min",item[@"runtime"]];
    NSArray *ratings=[type isEqual:@"tv"]?item[@"content_ratings"][@"results"]:item[@"release_dates"][@"results"];
    for(NSDictionary *r in ratings?:@[]){
        if(![r[@"iso_3166_1"] isEqual:@"US"])continue;
        NSString *cert=r[@"rating"];
        for(NSDictionary *d in r[@"release_dates"]?:@[])if([d[@"certification"] length]){cert=d[@"certification"];break;}
        if(cert.length)out[@"certification"]=cert;
        break;
    }
    NSMutableArray *cast=[NSMutableArray array],*directors=[NSMutableArray array],*seasons=[NSMutableArray array];
    for(NSDictionary *c in item[@"credits"][@"cast"]?:@[])if(c[@"name"] && cast.count<20)[cast addObject:c[@"name"]];
    for(NSDictionary *c in item[@"credits"][@"crew"]?:@[])if([c[@"job"] isEqual:@"Director"]&&c[@"name"])[directors addObject:c[@"name"]];
    for(NSDictionary *s in item[@"seasons"]?:@[])if([s[@"season_number"] integerValue]>0)[seasons addObject:s[@"season_number"]];
    out[@"cast"]=cast;out[@"director"]=directors;out[@"seasons"]=seasons;
    return out;
}
static NSData *RSTMDBResponse(NSString *target, NSInteger *status) {
    *status=400;
    NSDictionary *bad=@{@"error":@"invalid_request"};
    NSURLComponents *incoming=[NSURLComponents componentsWithString:target];
    NSArray *parts=[incoming.path componentsSeparatedByString:@"/"];
    if(parts.count<5 || ![parts[1] isEqual:@"api"] || ![parts[2] isEqual:@"tmdb"])return [NSJSONSerialization dataWithJSONObject:bad options:0 error:nil];
    NSString *action=parts[3],*type=parts[4],*idValue=parts.count>5?parts[5]:nil;
    if(![@[@"movie",@"tv"] containsObject:type])return [NSJSONSerialization dataWithJSONObject:bad options:0 error:nil];
    BOOL validID=idValue && [idValue rangeOfString:@"^[1-9][0-9]{0,8}$" options:NSRegularExpressionSearch].location!=NSNotFound;
    NSMutableArray *query=[NSMutableArray arrayWithObject:[NSURLQueryItem queryItemWithName:@"language" value:@"en-US"]];
    NSString *path=nil;
    if([action isEqual:@"popular"] && parts.count==5)path=[type stringByAppendingString:@"/popular"];
    else if([action isEqual:@"search"] && parts.count==5){
        NSString *q=nil;
        for(NSURLQueryItem *i in incoming.queryItems)if([i.name isEqual:@"query"])q=i.value;
        if(!q.length || q.length>200)return [NSJSONSerialization dataWithJSONObject:bad options:0 error:nil];
        path=[@"search/" stringByAppendingString:type];
        [query addObject:[NSURLQueryItem queryItemWithName:@"query" value:q]];
        [query addObject:[NSURLQueryItem queryItemWithName:@"include_adult" value:@"false"]];
    }else if([action isEqual:@"detail"] && parts.count==6 && validID){
        path=[NSString stringWithFormat:@"%@/%@",type,idValue];
        [query addObject:[NSURLQueryItem queryItemWithName:@"append_to_response" value:[type isEqual:@"movie"]?@"credits,release_dates":@"credits,content_ratings"]];
    }else if([action isEqual:@"season"] && [type isEqual:@"tv"] && parts.count==7 && validID &&
      [parts[6] rangeOfString:@"^[1-9][0-9]{0,2}$" options:NSRegularExpressionSearch].location!=NSNotFound){
        path=[NSString stringWithFormat:@"tv/%@/season/%@",idValue,parts[6]];
    }
    if(!path)return [NSJSONSerialization dataWithJSONObject:bad options:0 error:nil];
    NSString *token=RSReadTMDBToken();
    if(!token){*status=503;return [NSJSONSerialization dataWithJSONObject:@{@"error":@"tmdb_not_configured"} options:0 error:nil];}
    NSURLComponents *url=[NSURLComponents componentsWithString:[@"https://api.themoviedb.org/3/" stringByAppendingString:path]];
    url.queryItems=query;
    NSMutableURLRequest *request=[NSMutableURLRequest requestWithURL:url.URL cachePolicy:NSURLRequestReloadIgnoringLocalCacheData timeoutInterval:6];
    [request setValue:[@"Bearer " stringByAppendingString:token] forHTTPHeaderField:@"Authorization"];
    [request setValue:@"application/json" forHTTPHeaderField:@"Accept"];
    dispatch_semaphore_t done=dispatch_semaphore_create(0);
    __block NSData *responseData=nil;__block NSInteger upstream=502;
    NSURLSessionDataTask *task=[[NSURLSession sharedSession] dataTaskWithRequest:request completionHandler:^(NSData *data, NSURLResponse *response, NSError *error){
        if(!error && [response isKindOfClass:NSHTTPURLResponse.class]){
            upstream=[(NSHTTPURLResponse *)response statusCode];responseData=data;
        }
        dispatch_semaphore_signal(done);
    }];
    [task resume];
    if(dispatch_semaphore_wait(done,dispatch_time(DISPATCH_TIME_NOW,8*NSEC_PER_SEC))!=0){[task cancel];upstream=502;}
    if(upstream!=200 || !responseData){*status=502;return [NSJSONSerialization dataWithJSONObject:@{@"error":@"tmdb_unavailable"} options:0 error:nil];}
    NSDictionary *data=[NSJSONSerialization JSONObjectWithData:responseData options:0 error:nil];
    if(!data){*status=502;return [NSJSONSerialization dataWithJSONObject:@{@"error":@"invalid_response"} options:0 error:nil];}
    id result;
    if([action isEqual:@"detail"])result=RSNormalize(data,type);
    else if([action isEqual:@"season"]){
        NSMutableArray *videos=[NSMutableArray array];
        for(NSDictionary *e in data[@"episodes"]?:@[])if(e[@"episode_number"])
            [videos addObject:@{@"season":@([parts[6] integerValue]),@"episode":e[@"episode_number"],@"title":e[@"name"]?:@""}];
        result=@{@"videos":videos};
    }else{
        NSMutableArray *items=[NSMutableArray array];
        for(NSDictionary *item in data[@"results"]?:@[])[items addObject:RSNormalize(item,type)];
        result=@{@"results":items};
    }
    *status=200;return [NSJSONSerialization dataWithJSONObject:result options:0 error:nil];
}
