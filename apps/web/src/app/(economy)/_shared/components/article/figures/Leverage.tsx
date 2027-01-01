import styles from './story.module.css';

export function Leverage() {
  return (
    <figure className={`${styles.figure} ${styles.leverage}`}>
      <figcaption>같은 투자금, 다른 거래 한도</figcaption>
      <p>하이퍼리퀴드 무기한 선물의 최대 레버리지</p>
      {[['SK하이닉스',15],['삼성전자',10]].map(([name,limit])=>(
        <div key={name} className={styles.series}>
          <div>{name} 연계 상품 <strong>최대 {limit}배</strong></div>
          <div className={styles.scale} aria-hidden="true">
            {Array.from({length:15},(_,i)=><i key={i} data-fill={i<Number(limit)} />)}
          </div>
        </div>
      ))}
      <small>한 칸은 투자금의 1배입니다. 실제 거래에서 쓴 배수는 계정마다 다릅니다.</small>
    </figure>
  );
}
